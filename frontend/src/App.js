/**
 * App.js — Root component
 * Handles page navigation (simple state-based router — no react-router needed)
 */

import React, { useState } from "react";
import { Toaster } from "react-hot-toast";
import { useWallet } from "./hooks/useWallet";
import ConnectWallet from "./pages/ConnectWallet";
import AssetList from "./pages/AssetList";
import BookingForm from "./pages/BookingForm";
import Dashboard from "./pages/Dashboard";
import AdminPanel from "./pages/AdminPanel";
import Navbar from "./components/Navbar";
import "./App.css";

export default function App() {
  const wallet = useWallet();
  const [page, setPage] = useState("assets"); // 'assets' | 'book' | 'dashboard' | 'admin'
  const [selectedAsset, setSelectedAsset] = useState(null);

  // Navigate to booking form with a pre-selected asset
  const goToBook = (asset) => {
    setSelectedAsset(asset);
    setPage("book");
  };

  if (!wallet.account) {
    return (
      <div className="app">
        <Toaster position="top-right" />
        <ConnectWallet onConnect={wallet.connect} connecting={wallet.connecting} error={wallet.error} />
      </div>
    );
  }

  return (
    <div className="app">
      <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
      <Navbar
        account={wallet.account}
        isAdmin={wallet.isAdmin}
        isRegistered={wallet.isRegistered}
        currentPage={page}
        onNavigate={setPage}
      />

      <main className="main-content">
        {page === "assets" && (
          <AssetList
            account={wallet.account}
            isRegistered={wallet.isRegistered}
            onBook={goToBook}
          />
        )}
        {page === "book" && (
          <BookingForm
            account={wallet.account}
            isRegistered={wallet.isRegistered}
            asset={selectedAsset}
            onBack={() => setPage("assets")}
            onSuccess={() => setPage("dashboard")}
          />
        )}
        {page === "dashboard" && (
          <Dashboard account={wallet.account} isAdmin={wallet.isAdmin} />
        )}
        {page === "admin" && wallet.isAdmin && (
          <AdminPanel account={wallet.account} />
        )}
        {page === "admin" && !wallet.isAdmin && (
          <div className="access-denied">
            <h2>⛔ Access Denied</h2>
            <p>Only the contract admin can access this panel.</p>
          </div>
        )}
      </main>
    </div>
  );
}
