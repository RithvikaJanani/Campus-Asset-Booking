/**
 * Navbar.js — Top navigation bar
 */

import React from "react";

export default function Navbar({ account, isAdmin, isRegistered, currentPage, onNavigate }) {
  const short = account ? `${account.slice(0, 6)}…${account.slice(-4)}` : "";

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <span className="navbar-icon">🏛️</span>
        <span className="navbar-title">CampusBook</span>
        <span className="navbar-subtitle">Decentralized Asset Booking</span>
      </div>

      <div className="navbar-links">
        <button
          className={`nav-btn ${currentPage === "assets" ? "active" : ""}`}
          onClick={() => onNavigate("assets")}
        >
          Assets
        </button>
        <button
          className={`nav-btn ${currentPage === "dashboard" ? "active" : ""}`}
          onClick={() => onNavigate("dashboard")}
        >
          My Bookings
        </button>
        {isAdmin && (
          <button
            className={`nav-btn admin-btn ${currentPage === "admin" ? "active" : ""}`}
            onClick={() => onNavigate("admin")}
          >
            ⚙️ Admin
          </button>
        )}
      </div>

      <div className="navbar-wallet">
        {isAdmin && <span className="badge badge-admin">Admin</span>}
        {isRegistered && !isAdmin && <span className="badge badge-registered">Registered</span>}
        {!isRegistered && <span className="badge badge-unregistered">Unregistered</span>}
        <span className="wallet-address">{short}</span>
      </div>
    </nav>
  );
}
