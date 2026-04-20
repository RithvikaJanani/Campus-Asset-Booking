/**
 * contract.js — Ethers.js helpers for CampusBooking contract
 *
 * All contract calls go through these functions so the components
 * stay clean and free of Web3 boilerplate.
 */
/* global BigInt */
import { ethers } from "ethers";
import deploymentInfo from "./deployment.json";
import abiFile from "./CampusBookingABI.json";

export const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
export const CONTRACT_ABI = abiFile.abi;

// ── Provider / Signer helpers ──────────────────────────────────────────────

/**
 * Returns a read-only provider (no wallet needed)
 */
export function getProvider() {
  return new ethers.JsonRpcProvider("http://127.0.0.1:8545");
}

/**
 * Returns a signer connected to MetaMask
 */
export async function getSigner() {
  if (!window.ethereum) throw new Error("MetaMask not found. Please install it.");
  const provider = new ethers.BrowserProvider(window.ethereum);
  return provider.getSigner();
}

/**
 * Returns the contract instance (read-only)
 */
export function getContract() {
  return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, getProvider());
}

/**
 * Returns a writable contract instance (connected to signer)
 */
export async function getSignedContract() {
  const signer = await getSigner();
  return new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
}

// ── Read functions ─────────────────────────────────────────────────────────

/**
 * Fetch all assets from the contract
 */
export async function fetchAllAssets() {
  const contract = getContract();
  const raw = await contract.getAllAssets();
  return raw.map((a) => ({
    id: Number(a.id),
    name: a.name,
    description: a.description,
    hourlyRate: a.hourlyRate,           // BigInt (wei)
    hourlyRateEth: ethers.formatEther(a.hourlyRate),
    exists: a.exists,
  }));
}

/**
 * Fetch bookings for a specific user address
 */
export async function fetchUserBookings(userAddress) {
  const contract = getContract();
  const bookingIds = await contract.getUserBookings(userAddress);

  const bookingDetails = await Promise.all(
    bookingIds.map(async (id) => {
      const b = await contract.getBooking(id);
      return {
        id: Number(b.id),
        assetId: Number(b.assetId),
        user: b.user,
        startTime: Number(b.startTime),
        endTime: Number(b.endTime),
        amountPaid: b.amountPaid,
        amountPaidEth: ethers.formatEther(b.amountPaid),
        cancelled: b.cancelled,
      };
    })
  );
  return bookingDetails;
}

/**
 * Check if an address is registered
 */
export async function checkIsRegistered(address) {
  const contract = getContract();
  return contract.isRegistered(address);
}

/**
 * Get the admin address
 */
export async function getAdmin() {
  const contract = getContract();
  return contract.admin();
}

// ── Write functions ────────────────────────────────────────────────────────

/**
 * Book an asset
 * @param {number} assetId
 * @param {number} startTimestamp - Unix timestamp
 * @param {number} endTimestamp   - Unix timestamp
 * @param {bigint} value          - ETH amount in wei
 */
export async function bookAsset(assetId, startTimestamp, endTimestamp, value) {
  const contract = await getSignedContract();
  const tx = await contract.bookAsset(assetId, startTimestamp, endTimestamp, { value });
  return tx.wait();
}

/**
 * Cancel a booking
 * @param {number} bookingId
 */
export async function cancelBooking(bookingId) {
  const contract = await getSignedContract();
  const tx = await contract.cancelBooking(bookingId);
  return tx.wait();
}

/**
 * Admin: register a user
 */
export async function registerUser(address) {
  const contract = await getSignedContract();
  const tx = await contract.registerUser(address);
  return tx.wait();
}

/**
 * Admin: add an asset
 */
export async function addAsset(name, description, hourlyRateEth) {
  const contract = await getSignedContract();
  const hourlyRateWei = ethers.parseEther(String(hourlyRateEth));
  const tx = await contract.addAsset(name, description, hourlyRateWei);
  return tx.wait();
}

// ── Utility helpers ────────────────────────────────────────────────────────

/**
 * Calculate required ETH for a booking
 * @param {bigint} hourlyRate - in wei
 * @param {number} startTs
 * @param {number} endTs
 * @returns {bigint} total cost in wei
 */
export function calcBookingCost(hourlyRate, startTs, endTs) {
  const durationHours = BigInt((endTs - startTs) / 3600);
  return hourlyRate * durationHours;
}

/**
 * Format Unix timestamp to human-readable string
 */
export function formatTimestamp(ts) {
  return new Date(ts * 1000).toLocaleString();
}

/**
 * Convert datetime-local input string to Unix timestamp
 */
export function toUnixTimestamp(datetimeLocalStr) {
  return Math.floor(new Date(datetimeLocalStr).getTime() / 1000);
}
