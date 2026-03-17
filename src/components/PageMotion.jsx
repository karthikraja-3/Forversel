const PageMotion = ({ children, className = "" }) => {
  return (
    <div className={`page-motion ${className}`.trim()}>
      {children}
    </div>
  );
};

export default PageMotion;
