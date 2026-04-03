import { useState } from "react";
import { detectDeepfake } from "../api/client";

export function useDeepfakeDetection() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const runDetection = async (file) => {
    try {
      setLoading(true);
      setError("");
      const data = await detectDeepfake(file);
      setResult(data);
    } catch (err) {
      setError(err.message || "Something went wrong");
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return {
    loading,
    result,
    error,
    runDetection
  };
}
