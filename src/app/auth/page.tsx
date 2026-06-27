"use client";
import { loginSchema, registerSchema } from "@/lib/validators/auth";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export default function AuthPage() {
  const router = useRouter();

  const [isLogin, setIsLogin] = useState(true);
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
    } catch (err) {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full px-3 py-2 bg-zinc-800 rounded-md outline-none border border-zinc-700 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition";

  return (
    <div className="h-screen flex items-center justify-center bg-black text-white px-4">
      <div className="w-full max-w-md p-6 bg-zinc-900 rounded-2xl shadow-lg border border-zinc-800">

        <h1 className="text-2xl font-semibold mb-2 text-center">
          {isLogin ? "Welcome back" : "Create account"}
        </h1>

        <p className="text-sm text-zinc-400 text-center mb-6">
          {isLogin
            ? "Login to continue to your dashboard"
            : "Sign up to get started"}
        </p>

        {!isLogin && (
          <div className="mb-3">
            <label className="text-sm text-zinc-400">Full Name</label>
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="John Doe"
            />
            {errors.name && (
              <p className="text-red-500 text-sm mt-1">{errors.name}</p>
            )}
          </div>
        )}

        <div className="mb-3">
          <label className="text-sm text-zinc-400">Email</label>
          <input
            className={inputClass}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
          {errors.email && (
            <p className="text-red-500 text-sm mt-1">{errors.email}</p>
          )}
        </div>

        <div className="mb-4">
          <label className="text-sm text-zinc-400">Password</label>
          <input
            type="password"
            className={inputClass}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          {errors.password && (
            <p className="text-red-500 text-sm mt-1">{errors.password}</p>
          )}
        </div>

        <button
          onClick={handleAuth}
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 transition p-2 rounded-md font-medium disabled:opacity-50"
        >
          {loading
            ? "Please wait..."
            : isLogin
            ? "Login"
            : "Create Account"}
        </button>

        <p
          className="text-sm mt-4 text-center text-zinc-400 cursor-pointer hover:text-white transition"
          onClick={() => setIsLogin(!isLogin)}
        >
          {isLogin
            ? "Don't have an account? Sign up"
            : "Already have an account? Login"}
        </p>
      </div>
    </div>
  );
}