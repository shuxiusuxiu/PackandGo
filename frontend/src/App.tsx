import { Route, Routes } from "react-router-dom";

import HomePage from "./pages/HomePage";
import TripPage from "./pages/TripPage";
import MemoryPage from "./pages/MemoryPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/trip/:tripId" element={<TripPage />} />
      <Route path="/memory" element={<MemoryPage />} />
    </Routes>
  );
}
