import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";

import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase, isPasswordRecovery, finishPasswordRecovery } from "@/integrations/supabase/client";
import { z } from "zod";

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [isResetPassword, setIsResetPassword] = useState(isPasswordRecovery);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const navigate = useNavigate();

  const schema = useMemo(
    () =>
      z.object({
        email: z.string().email("Please enter a valid email"),
        password: z
          .string()
          .min(8, "Password must be at least 8 characters")
          .max(72, "Password is too long"),
        name: z.string().optional(),
      }),
    []
  );

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || isPasswordRecovery()) {
        setIsResetPassword(true);
        setIsForgotPassword(false);
        return;
      }
      if (session?.user) navigate("/dashboard");
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isForgotPassword) {
      const emailResult = z.string().email("Please enter a valid email").safeParse(email);
      if (!emailResult.success) {
        toast.error(emailResult.error.issues[0]?.message ?? "Please enter a valid email");
        return;
      }

      setIsLoading(true);
      try {
        const { error } = await supabase.auth.resetPasswordForEmail(emailResult.data, {
          redirectTo: `${window.location.origin}/auth`,
        });
        if (error) throw error;

        toast.success("Password reset email sent. Check your inbox.");
        setIsForgotPassword(false);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Could not send reset email";
        toast.error(message);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (isResetPassword) {
      const parsedPassword = schema.shape.password.safeParse(password);
      if (!parsedPassword.success) { toast.error(parsedPassword.error.issues[0].message); return; }
      setIsLoading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session || !isPasswordRecovery()) throw new Error("Reset link is invalid or expired. Request a new link.");
        const { error } = await supabase.auth.updateUser({ password: parsedPassword.data });
        if (error) throw error;
        finishPasswordRecovery();
        setIsResetPassword(false);
        toast.success("Password updated successfully!");
        navigate("/dashboard");
      } catch (error) { toast.error(error instanceof Error ? error.message : "Password reset failed"); }
      finally { setIsLoading(false); }
      return;
    }
    const parsed = (isLogin ? schema.extend({password:z.string().min(1,"Enter your password")}) : schema).safeParse({ email, password, name });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Please check your details");
      return;
    }

    setIsLoading(true);
    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error) throw error;

        toast.success("Welcome back!");
        navigate("/dashboard");
        return;
      }

      const redirectUrl = `${window.location.origin}/`;
      const { data, error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: name || undefined,
          },
        },
      });
      if (error) throw error;

      // With auto-confirm enabled, most environments will return a session immediately.
      if (data.session) {
        toast.success("Account created successfully!");
        navigate("/dashboard");
      } else {
        toast.success("Account created — please check your email to confirm.");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Authentication failed";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  const title = isResetPassword ? "Set a new password" : isForgotPassword ? "Reset your password" : isLogin ? "Welcome back" : "Create your account";
  const setLoginMode = async () => {
    if (isResetPassword) {
      const { error } = await supabase.auth.signOut();
      if(error) { toast.error("Could not exit recovery. Try again."); return; }
      finishPasswordRecovery();
    }
    setIsForgotPassword(false);
    setIsResetPassword(false);
    setIsLogin(true);
  };
  return (
    <div className="min-h-screen bg-background">
      <header className="flex min-h-16 items-center justify-between gap-3 border-b bg-card px-4 sm:px-8">
        <Link to="/" aria-label="TexIntel home"><Logo/></Link><ThemeToggle collapsed/>
      </header>
      <main className="mx-auto grid max-w-6xl min-w-0 items-stretch gap-6 px-4 py-6 sm:px-8 sm:py-12 lg:grid-cols-[1fr_1fr]">
        <div className="hidden min-h-[540px] flex-col justify-between overflow-hidden rounded-lg bg-[#142D40] text-white lg:flex">
          <div className="p-9"><p className="text-sm text-[#8ed7cd] font-semibold">Textile market intelligence</p><h2 className="mt-4 max-w-sm text-3xl font-semibold leading-tight">Market data. Better informed decisions.</h2><p className="mt-3 text-sm text-slate-300">Access historical prices, analysis and market outlooks in your workspace.</p></div>
          <img src="/textile-mill.png" alt="Yarn cones on a textile production floor" className="h-[300px] w-full object-cover" />
        </div>
        <div className="panel flex min-w-0 flex-col justify-center p-5 sm:p-10">
          <div className="mx-auto w-full max-w-md">
            <Link to="/" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4"/>Back to home</Link>
            <h1 className="page-title">{title}</h1>
            <p className="page-description">{isResetPassword ? "Choose a secure new password." : isForgotPassword ? "We'll send a password reset link to your email." : isLogin ? "Sign in to your TexIntel workspace." : "Register to access TexIntel."}</p>
            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              {!isLogin && !isForgotPassword && !isResetPassword && <div className="space-y-2"><Label htmlFor="name">Full name</Label><Input id="name" autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name"/></div>}
              {!isResetPassword && <div className="space-y-2"><Label htmlFor="email">Email address</Label><Input id="email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></div>}
              {!isForgotPassword && <div className="space-y-2">
                <div className="flex flex-wrap justify-between gap-2"><Label htmlFor="password">Password</Label>{isLogin&&!isResetPassword&&<button className="text-xs font-medium text-primary hover:underline" type="button" onClick={()=>setIsForgotPassword(true)}>Forgot password?</button>}</div>
                <div className="relative"><Input id="password" type={showPassword?"text":"password"} autoComplete={isLogin&&!isResetPassword?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)} className="pr-12" placeholder="Enter password"/><button type="button" aria-label={showPassword?"Hide password":"Show password"} onClick={()=>setShowPassword(v=>!v)} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-muted-foreground hover:text-foreground">{showPassword?<EyeOff className="h-4 w-4"/>:<Eye className="h-4 w-4"/>}</button></div>
                {(!isLogin||isResetPassword)&&<p className="text-xs text-muted-foreground">Use at least 8 characters.</p>}
              </div>}
              <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
                {isLoading?<><Loader2 className="animate-spin"/>Please wait…</>:<>{isForgotPassword?"Send reset link":isResetPassword?"Update password":isLogin?"Sign in":"Create account"}<ArrowRight/></>}
              </Button>
            </form>
            <div className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">
              {isResetPassword||isForgotPassword?<button type="button" onClick={setLoginMode} className="font-medium text-primary hover:underline">Back to sign in</button>:<>{isLogin?"New to TexIntel?":"Already have an account?"} <button type="button" onClick={()=>{setIsLogin(v=>!v);setShowPassword(false)}} className="font-medium text-primary hover:underline">{isLogin?"Create an account":"Sign in"}</button></>}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
export default Auth;
