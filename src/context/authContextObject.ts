import { createContext } from "react";

import type { AuthContextType } from "../types/auth";

export const AuthContextObject = createContext<AuthContextType | undefined>(undefined);

export const TOKEN_KEY = "shopora_access_token";
export const USER_KEY = "shopora_user";
export const REFRESH_TOKEN_KEY = "shopora_refresh_token";

export const SESSION_TOKEN_KEY = "shopora_session_token";
export const SESSION_USER_KEY = "shopora_session_user";
export const SESSION_REFRESH_TOKEN_KEY = "shopora_session_refresh_token";
