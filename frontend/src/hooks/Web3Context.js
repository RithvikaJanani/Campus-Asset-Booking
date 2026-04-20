/**
 * Web3Context.js
 * --------------
 * Global React context providing wallet state, contract data,
 * and action functions to all child components.
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  connectWallet,
  getCurrentAccount,
  getAllAssets,
  isUserRegistered,
  getAdminAddress,
  getUserBookings,
} from "../utils/contract";

const Web3Context = createContext(null);

export function Web3Provider({ children }) {
  // ── State ──────────────────────────────────────────────────────────────────
  const [account,      setAccount]      = useState(null);
  const [isAdmin,      setIsAdmin]      = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);
  const [assets,       setAssets]       = useState([]);
  const [userBookings, setUserBookings] = useState([]);
  const [loading,      setLoading]      = useState(false);
  const [error,        setError]        = useState(null);

  // ── Load all on-chain data for connected account ───────────────────────────
  const loadData = useCallback(async (addr) => {
    if (!addr) return;
    setLoading(true);
    setError(null);
    try {
      const [adminAddr, registered, allAssets, bookings] = await Promise.all([
        getAdminAddress(),
        isUserRegistered(addr),
        getAllAssets(),
        getUserBookings(addr),
      ]);

      setIsAdmin(adminAddr.toLowerCase() === addr.toLowerCase());
      setIsRegistered(registered);
      setAssets(allAssets);
      setUserBookings(bookings);
    } catch (err) {
      setError(err.message || "Failed to load blockchain data");
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Auto-connect if already authorised ────────────────────────────────────
  useEffect(() => {
    getCurrentAccount().then((addr) => {
      if (addr) {
        setAccount(addr);
        loadData(addr);
      }
    });
  }, [loadData]);

  // ── Listen for MetaMask account / chain changes ────────────────────────────
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      const addr = accounts[0] || null;
      setAccount(addr);
      if (addr) loadData(addr);
      else {
        setIsAdmin(false);
        setIsRegistered(false);
        setAssets([]);
        setUserBookings([]);
      }
    };

    const handleChainChanged = () => window.location.reload();

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged",    handleChainChanged);

    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged",    handleChainChanged);
    };
  }, [loadData]);

  // ── Connect wallet action ──────────────────────────────────────────────────
  const connect = async () => {
    setLoading(true);
    setError(null);
    try {
      const addr = await connectWallet();
      setAccount(addr);
      await loadData(addr);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // ── Refresh data (call after transactions) ─────────────────────────────────
  const refresh = () => {
    if (account) loadData(account);
  };

  return (
    <Web3Context.Provider value={{
      account, isAdmin, isRegistered,
      assets, userBookings,
      loading, error,
      connect, refresh,
    }}>
      {children}
    </Web3Context.Provider>
  );
}

export function useWeb3() {
  const ctx = useContext(Web3Context);
  if (!ctx) throw new Error("useWeb3 must be used inside <Web3Provider>");
  return ctx;
}
