import Cookies from "js-cookie";

/**
 * Checks for access token in cookies and redirects to /login if missing.
 */
export const checkToken = (router) => {
  const token = Cookies.get("accessToken");

  if (!token) {
    router?.push("/login");
    return null;
  }

  return token;
};

/**
 * Checks for access token without redirecting.
 * Updates UI error/loading state if callbacks are provided.
 */
export const checkTokenWithStay = ({
  setError,
  setIsUploading,
  errorMessage = "Session expired. Please refresh the page.",
} = {}) => {
  const token = Cookies.get("accessToken");

  if (!token) {
    setError?.(errorMessage);
    setIsUploading?.(false);
    return null;
  }

  return token;
};
