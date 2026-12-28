import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@chakra-ui/react";
import { apiRequest } from "./client";

export function useApi(path) {
  const [state, setState] = useState({ loading: true });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    setState((prev) => ({ ...prev, loading: true, error: undefined }));
    let next;
    try {
      next = { data: await apiRequest(path), loading: false };
    } catch (error) {
      next = { error, loading: false };
    }
    if (request === latest.current) setState((prev) => ({ ...prev, ...next }));
  }, [path]);

  useEffect(() => {
    reload();
    return () => {
      latest.current += 1;
    };
  }, [reload]);

  return { ...state, reload };
}

// run(request, successTitle) resolves to true when it worked. The title can be a function of the result,
// and nothing is shown when it returns nothing; failures show the server's message.
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (request, title, description) => {
    setBusy(true);
    try {
      const result = await request();
      const message = typeof title === "function" ? title(result) : title;
      if (message) toast({ title: message, description, status: "success", duration: description ? 8000 : 4000, isClosable: true, position: "top" });
      return true;
    } catch (error) {
      toast({
        title: "That didn't work",
        description: error.message,
        status: "error",
        duration: 6000,
        isClosable: true,
        position: "top",
      });
      return false;
    } finally {
      setBusy(false);
    }
  };
  return [run, busy];
}
