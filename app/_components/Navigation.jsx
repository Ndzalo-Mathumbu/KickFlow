import NavLinks from "./NavLinks";

const Navigation = function ({ mobileShop = false, headerRow = false, productDetail = false }) {
  return <NavLinks mobileShop={mobileShop} headerRow={headerRow} productDetail={productDetail} />;
};
export default Navigation;
