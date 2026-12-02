import { createContext } from "react";

import type { AuthContextType } from "../types/auth";

export const AuthContextObject = createContext<AuthContextType | undefined>(undefined);

export const SESSION_TOKEN_KEY = "shopora_session_token";
export const SESSION_USER_KEY = "shopora_session_user";
export const SESSION_REFRESH_TOKEN_KEY = "shopora_session_refresh_token";
export const SESSION_TOKEN_EXPIRY_KEY = "shopora_session_token_expiry";
export const SESSION_REFRESH_TOKEN_EXPIRY_KEY = "shopora_session_refresh_token_expiry";

export const TOKEN_REFRESH_THRESHOLD_MS = 5 * 60 * 1000;
export const REFRESH_TOKEN_ROTATION_WINDOW_MS = 30 * 1000;
