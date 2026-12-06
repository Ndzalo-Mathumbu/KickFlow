const Main = function ({ children, className, id }) {
  return (
    <main
      id={id}
      className={
        className
      } /* className="flex justify-center items-center min-h-screen" */
    >
      {children}
    </main>
  );
};
export default Main;
