"use client";
import Image from "next/image";
import Link from "next/link";
import React from "react";
import { UserPlus } from "lucide-react";
import googleImage from "../../public/googleImage.png";

const SignUpForm = function () {
  return (
    <div className="w-80 rounded-xl bg-gray-900 p-8 text-gray-100 mx-auto my-auto">
      <p className="text-center text-2xl font-bold">Create Account</p>
      <p className="mt-2 text-center text-xs text-gray-400">
        Join KickFlow to discover, buy, and sell sneakers with verified accounts.
      </p>

      <div className="mt-6">
        <a
          href="/api/cognito/login?screen=signup"
          className="flex w-full items-center justify-center gap-2 rounded-md bg-purple-400 py-3 font-semibold text-gray-900 hover:bg-purple-300 transition"
        >
          <UserPlus className="w-4 h-4" aria-hidden="true" />
          Sign up with Email
        </a>
      </div>

      <div className="flex items-center pt-5">
        <div className="h-px flex-1 bg-gray-700"></div>
        <p className="px-3 text-sm text-gray-400">Continue with Google</p>
        <div className="h-px flex-1 bg-gray-700"></div>
      </div>

      <div className="flex justify-center mt-4 gap-2">
        <a
          href="/api/cognito/login?provider=Google"
          aria-label="Sign up with Google"
          className="rounded-md border border-gray-700 bg-gray-950/60 px-4 py-2.5 flex items-center gap-3 hover:border-purple-400 transition"
        >
          <Image
            className="rounded-full"
            quality={100}
            alt="Google icon"
            src={googleImage}
            width={24}
            height={24}
          />
          <span className="text-sm font-medium text-gray-100">Google</span>
        </a>
      </div>

      <p className="text-center text-xs text-gray-400 mt-5">
        Already have an account?{" "}
        <Link
          href="/sign-in"
          className="text-gray-100 hover:underline hover:decoration-purple-400"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
};

export default SignUpForm;
