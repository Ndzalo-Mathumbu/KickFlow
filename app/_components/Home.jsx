"use client";
import { useRouter } from "next/navigation";
import { Button } from "./UI/button";
import Image from "next/image";
import {
  ConverseLogoWhite,
  PumaLogoWhite,
  NikeLogoWhite,
  NewBLogoWhite,
  AdidasLogoWhite,
} from "@/app/_lib/helper";
import gsap from "gsap";
import { useEffect, useRef } from "react";

const Home = function () {
  const logostrackRef = useRef(null);
  const animationPauseRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    const width = logostrackRef.current.scrollWidth / 2;
    animationPauseRef.current = gsap.timeline({ repeat: -1 });
    animationPauseRef.current.to(logostrackRef.current, {
      x: -width,
      duration: 13,
      ease: "none",
    });
    animationPauseRef.current.set(logostrackRef.current, {
      x: 0,
    });
  }, []);
  return (
    <>
      <section className="relative h-[76dvh] w-full overflow-hidden bg-black">
        <video
          className="absolute inset-0 h-full w-full object-cover"
          src={process.env.NEXT_PUBLIC_KICKFLOW_HERO_VIDEO}
          autoPlay
          muted
          loop
        ></video>
        <div className="absolute inset-0 z-10 bg-linear-to-b from-black/50 from-60% to-black/80">
          <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-transparent via-transparent to-black" />
          <div className="absolute bottom-8 left-6 z-20 w-[min(42rem,calc(100%-3rem))] sm:bottom-12 sm:left-10 lg:bottom-16 lg:left-14">
            <p className="max-w-2xl text-2xl font-semibold leading-tight sm:text-4xl lg:text-5xl">STEP INTO SOMETHING DIFFERENT.</p>
            <p className="my-3 text-base sm:my-5 sm:text-xl">Discover your next pair.</p>
            <Button
              onClick={() => router.push("/shop")}
              className="mt-2 w-45 cursor-pointer rounded-xs bg-white text-[17px] font-semibold text-black hover:scale-102 hover:bg-white hover:text-black"
            >
              SHOP NOW
            </Button>
          </div>
        </div>
      </section>
      <section className="flex h-[24dvh] max-w-full items-center overflow-hidden bg-black">
        <div
          ref={logostrackRef}
          onMouseEnter={() => animationPauseRef.current?.pause()}
          onMouseLeave={() => animationPauseRef.current?.resume()}
          className="flex h-full items-center"
        >
          <div className="relative h-20 w-36 shrink-0 sm:h-28 sm:w-48 lg:h-36 lg:w-64 flex items-center justify-center">
            <Image
              src={ConverseLogoWhite}
              fill
              sizes="(max-width: 640px) 144px, (max-width: 1024px) 192px, 256px"
              quality={100}
              className="object-cover"
              alt="converseLogo"
            />
          </div>
          <div className="relative h-20 w-36 shrink-0 sm:h-28 sm:w-48 lg:h-36 lg:w-64 flex items-center justify-center">
            <Image
              src={PumaLogoWhite}
              fill
              sizes="(max-width: 640px) 144px, (max-width: 1024px) 192px, 256px"
              quality={100}
              className="object-cover"
              alt="pumaLogo"
            />
          </div>
          <div className="relative h-20 w-36 shrink-0 sm:h-28 sm:w-48 lg:h-36 lg:w-64 flex items-center justify-center">
            <Image
              src={NikeLogoWhite}
              fill
              sizes="(max-width: 640px) 144px, (max-width: 1024px) 192px, 256px"
              quality={100}
              className="object-contain"
              alt="nikeLogo"
            />
          </div>
          <div className="relative h-20 w-36 shrink-0 sm:h-28 sm:w-48 lg:h-36 lg:w-64 flex items-center justify-center">
            <Image
              src={NewBLogoWhite}
              fill
              sizes="(max-width: 640px) 144px, (max-width: 1024px) 192px, 256px"
              quality={100}
              className="object-cover"
              alt="newBalanceLogo"
            />
          </div>
          <div className="relative h-20 w-36 shrink-0 sm:h-28 sm:w-48 lg:h-36 lg:w-64 flex items-center justify-center">
            <Image
              src={AdidasLogoWhite}
              fill
              sizes="(max-width: 640px) 144px, (max-width: 1024px) 192px, 256px"
              quality={100}
              className="object-cover"
              alt="adidasLogo"
            />
          </div>

          <div className="relative h-20 w-36 shrink-0 sm:h-28 sm:w-48 lg:h-36 lg:w-64 flex items-center justify-center">
            <Image
              src={ConverseLogoWhite}
              fill
              sizes="(max-width: 640px) 144px, (max-width: 1024px) 192px, 256px"
              quality={100}
              className="object-cover"
              alt="converseLogo"
            />
          </div>
          <div className="relative h-20 w-36 shrink-0 sm:h-28 sm:w-48 lg:h-36 lg:w-64 flex items-center justify-center">
            <Image
              src={PumaLogoWhite}
              fill
              sizes="(max-width: 640px) 144px, (max-width: 1024px) 192px, 256px"
              quality={100}
              className="object-cover"
              alt="pumaLogo"
            />
          </div>
          <div className="relative h-20 w-36 shrink-0 sm:h-28 sm:w-48 lg:h-36 lg:w-64 flex items-center justify-center">
            <Image
              src={NikeLogoWhite}
              fill
              sizes="(max-width: 640px) 144px, (max-width: 1024px) 192px, 256px"
              quality={100}
              className="object-contain"
              alt="nikeLogo"
            />
          </div>
          <div className="relative h-20 w-36 shrink-0 sm:h-28 sm:w-48 lg:h-36 lg:w-64 flex items-center justify-center">
            <Image
              src={NewBLogoWhite}
              fill
              sizes="(max-width: 640px) 144px, (max-width: 1024px) 192px, 256px"
              quality={100}
              className="object-cover"
              alt="newBalanceLogo"
            />
          </div>
          <div className="relative h-20 w-36 shrink-0 sm:h-28 sm:w-48 lg:h-36 lg:w-64 flex items-center justify-center">
            <Image
              src={AdidasLogoWhite}
              fill
              sizes="(max-width: 640px) 144px, (max-width: 1024px) 192px, 256px"
              quality={100}
              className="object-cover"
              alt="adidasLogo"
            />
          </div>
        </div>
      </section>
    </>
  );
};
export default Home;
