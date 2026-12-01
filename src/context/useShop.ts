import { useContext } from "react";

import { ShopContextObject as ShopContext } from "./shopContextObject";

export function useShop() {
  const context = useContext(ShopContext);

  if (!context) {
    throw new Error("useShop must be used inside ShopProvider");
  }

  return context;
}
