import VerifyEmail from "../_components/VerifyEmail";

const Page = async function ({ searchParams }) {
  const { token } = await searchParams;

  return <VerifyEmail token={token} />;
};

// Next.js requires each route page to export an active React component.
export default Page;
