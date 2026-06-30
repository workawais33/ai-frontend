"use client";

import { loginSchema, registerSchema } from "@/lib/validators/auth";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

export default function AuthPage() {
  const router = useRouter();

  const [isLogin, setIsLogin] = useState(() => {
    if (typeof window === "undefined") return true;
    const mode = new URLSearchParams(window.location.search).get("mode");
    return mode !== "signup";
  });
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const API_URL = process.env.NEXT_PUBLIC_API_URL;

  const handleAuth = async () => {
    setErrors({});

    const result = isLogin
      ? loginSchema.safeParse({ email, password })
      : registerSchema.safeParse({ name, email, password });

    if (!result.success) {
      const newErrors: Record<string, string> = {};

      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as string;
        newErrors[field] = issue.message;
      });

      setErrors(newErrors);
      return;
    }

    setLoading(true);

    const url = isLogin
      ? `${API_URL}/auth/login`
      : `${API_URL}/auth/register`;

    const body = isLogin
      ? { email, password }
      : { name, email, password };

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.message || "Something went wrong");
        return;
      }

      if (isLogin) {
        localStorage.setItem("token", data.access_token);
        toast.success("Login successful");
        router.push("/chat");
      } else {
        toast.success("Account created! Please login.");
        setIsLogin(true);
      }
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen flex items-center justify-center bg-zinc-950 text-white px-4">

      <Card className="w-full max-w-md bg-zinc-900 border border-zinc-800 shadow-xl">

        <CardHeader className="text-center">
          <CardTitle className="text-2xl text-white">
            {isLogin ? "Welcome back" : "Create account"}
          </CardTitle>
          <p className="text-sm text-zinc-400 mt-1">
            {isLogin
              ? "Login to continue your dashboard"
              : "Sign up to get started"}
          </p>
        </CardHeader>

        <CardContent className="space-y-4">

          {!isLogin && (
            <div className="space-y-1 text-gray-300">
              <Label>Full Name</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                className="bg-zinc-950 border-zinc-800"
              />
              {errors.name && (
                <p className="text-red-500 text-sm">{errors.name}</p>
              )}
            </div>
          )}

          <div className="space-y-1 text-gray-300">
            <Label>Email</Label>
            <Input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className=" bg-black border-zinc-800"
            />
            {errors.email && (
              <p className="text-red-500 text-sm">{errors.email}</p>
            )}
          </div>

          <div className="space-y-1 text-gray-300">
            <Label>Password</Label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="bg-zinc-950 border-zinc-800"
            />
            {errors.password && (
              <p className="text-red-500 text-sm">{errors.password}</p>
            )}
          </div>

          <Button
            onClick={handleAuth}
            disabled={loading}
            className="w-full bg-teal-300 hover:bg-teal-300"
          >
            {loading
              ? "Please wait..."
              : isLogin
              ? "Login"
              : "Create Account"}
          </Button>

          <p
            className="text-sm text-center text-zinc-400 cursor-pointer hover:text-white"
            onClick={() => setIsLogin(!isLogin)}
          >
            {isLogin
              ? "Don't have an account? Sign up"
              : "Already have an account? Login"}
          </p>

        </CardContent>
      </Card>

    </div>
  );
}