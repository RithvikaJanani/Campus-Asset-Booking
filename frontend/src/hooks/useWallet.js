/**
 * useWallet.js — Custom React hook for MetaMask wallet state
 *
 * Handles:
 *  - Connecting MetaMask
 *  - Tracking current account
 *  - Detecting account / network changes
 *  - Checking if the user is registered + if they are admin
 */

import { useState, useEffect, useCallback } from "react";
import { checkIsRegistered, getAdmin } from "../utils/contract";

export function useWallet() {
  const [account, setAccount] = useState(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState(null);

  // ── Connect wallet ─────────────────────────────────────────────────────
  const connect = useCallback(async () => {
    if (!window.ethereum) {
      setError("MetaMask not detected. Please install MetaMask.");
      return;
    }
    try {
      setConnecting(true);
      setError(null);
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      setAccount(accounts[0]);
    } catch (err) {
      setError(err.message || "Connection rejected.");
    } finally {
      setConnecting(false);
    }
  }, []);

  // ── Refresh role info when account changes ─────────────────────────────
  useEffect(() => {
    if (!account) return;

    const fetchRoles = async () => {
      try {
        const [registered, adminAddr] = await Promise.all([
          checkIsRegistered(account),
          getAdmin(),
        ]);
        setIsRegistered(registered);
        setIsAdmin(adminAddr.toLowerCase() === account.toLowerCase());
      } catch {
        // Contract might not be deployed yet
        setIsRegistered(false);
        setIsAdmin(false);
      }
    };

    fetchRoles();
  }, [account]);

  // ── Listen for account / network changes ──────────────────────────────
  useEffect(() => {
    if (!window.ethereum) return;

    const handleAccountsChanged = (accounts) => {
      setAccount(accounts[0] || null);
    };

    const handleChainChanged = () => {
      window.location.reload(); // simplest way to handle network switch
    };

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    // Auto-connect if already authorized
    window.ethereum
      .request({ method: "eth_accounts" })
      .then((accounts) => { if (accounts[0]) setAccount(accounts[0]); });

    return () => {
      window.ethereum.removeListener("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, []);

  return { account, isRegistered, isAdmin, connecting, error, connect };
}
