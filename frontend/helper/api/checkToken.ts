import Cookies from "js-cookie";

interface RouterLike {
  push: (href: string) => void;
}

interface CheckTokenWithStayOptions {
  setError?: (message: string) => void;
  setIsUploading?: (value: boolean) => void;
  errorMessage?: string;
}

/**
 * Checks for access token in cookies and redirects to /login if missing.
 */
export const checkToken = (router?: RouterLike): string | null => {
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
}: CheckTokenWithStayOptions = {}): string | null => {
  const token = Cookies.get("accessToken");

  if (!token) {
    setError?.(errorMessage);
    setIsUploading?.(false);
    return null;
  }

  return token;
};
