import HomePage from "./pages/HomePage";
import HistoryPage from "./pages/HistoryPage";
import WebcamPage from "./pages/WebcamPage";
import { Navigate, Route, Routes } from "react-router-dom";

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/history" element={<HistoryPage />} />
      <Route path="/webcam" element={<WebcamPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
