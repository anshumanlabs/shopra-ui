import { createContext } from "react";

import type { ShopContextType } from "../types";

export const ShopContextObject = createContext<ShopContextType | undefined>(undefined);
