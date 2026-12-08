import SignInForm from "../_components/SignIn";
import VerifyEmail from "../_components/VerifyEmail";
import VerifySendNewEmailVerificationLink from "../_components/VerifySendNewEmailVerificationLink";


import {Metadata} from 'next'

export const generateMetadata = async function(){
return{
title: "Sign-In",
    description:
      "Explore the latest sneakers on KickFlow. Discover Nike, Adidas, Jordan and more from independent sneaker sellers.",

    alternates: {
      canonical: "/shop",
    },

    openGraph: {
      title: "Shop Sneakers Online | KickFlow",
      description:
        "Discover and shop sneakers from independent sellers on KickFlow.",
      url: "/shop",
      siteName: "KickFlow",
      type: "website",
      images: [
        {
          url:  "https://d1kwz9lny18c3r.cloudfront.net/images/KICKFLOW%20DARK%20MODE%20LOGO.png",
          width: 1200,
          height: 630,
          alt: "Shop sneakers on KickFlow",
        },
      ],
    },

    twitter: {
      card: "summary_large_image",
      title: "Shop Sneakers Online | KickFlow",
      description:
        "Discover and shop sneakers on KickFlow.",
      images: [ "https://d1kwz9lny18c3r.cloudfront.net/images/KICKFLOW%20DARK%20MODE%20LOGO.png"],
    },
  };
}

const Page = async function ({ searchParams }) {
  const { token } = await searchParams;
  return (
    <>
      <SignInForm />
      {token && (
        <>
          <VerifyEmail token={token} />
          <VerifySendNewEmailVerificationLink token={token} />
        </>
      )}
    </>
  );
};

export default Page;
