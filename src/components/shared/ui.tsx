"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#272B32] bg-[#121419] p-5",
        className
      )}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = false,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: React.ComponentType<{ className?: string }>;
  accent?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-2xl border border-[#272B32] bg-[#121419] p-5 hover:border-[#353A44] transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#90949E]">
            {label}
          </p>
          <p
            className={cn(
              "mt-2 text-2xl font-bold tracking-tight",
              accent ? "text-[#C6FF45]" : "text-white"
            )}
          >
            {value}
          </p>
          {sublabel && (
            <p className="mt-1 text-xs text-[#90949E]">{sublabel}</p>
          )}
        </div>
        {Icon && (
          <div className="w-10 h-10 rounded-xl bg-[#191C22] border border-[#272B32] flex items-center justify-center text-[#C6FF45] shrink-0">
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function Badge({
  children,
  variant = "default",
  className,
}: {
  children: React.ReactNode;
  variant?: "default" | "lime" | "success" | "warning" | "danger";
  className?: string;
}) {
  const styles = {
    default: "bg-[#191C22] text-[#90949E] border-[#272B32]",
    lime: "bg-[#C6FF45]/15 text-[#C6FF45] border-[#C6FF45]/30",
    success: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    warning: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    danger: "bg-red-500/15 text-red-400 border-red-500/30",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = "primary",
  loading = false,
  className,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
}) {
  const styles = {
    primary:
      "bg-[#C6FF45] hover:bg-[#d2ff6b] text-[#08090B] font-semibold shadow-sm",
    secondary:
      "bg-[#191C22] hover:bg-[#22262E] text-white border border-[#272B32] font-medium",
    ghost: "bg-transparent hover:bg-[#191C22] text-[#90949E] hover:text-white",
    danger:
      "bg-red-500/15 hover:bg-red-500/25 text-red-400 border border-red-500/30 font-medium",
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        styles[variant],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Input({
  label,
  error,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  error?: string;
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-medium text-[#90949E]">
          {label}
        </label>
      )}
      <input
        className={cn(
          "w-full rounded-xl border border-[#272B32] bg-[#191C22] px-3.5 py-2.5 text-sm text-white placeholder:text-[#5E636E] focus:border-[#C6FF45] focus:outline-none transition-colors",
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}

export function Select({
  label,
  children,
  className,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string;
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-medium text-[#90949E]">
          {label}
        </label>
      )}
      <select
        className={cn(
          "w-full rounded-xl border border-[#272B32] bg-[#191C22] px-3.5 py-2.5 text-sm text-white focus:border-[#C6FF45] focus:outline-none transition-colors",
          className
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = "max-w-2xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className={cn(
              "relative z-10 w-full rounded-2xl border border-[#272B32] bg-[#121419] shadow-2xl max-h-[90vh] flex flex-col",
              maxWidth
            )}
          >
            <div className="flex items-center justify-between border-b border-[#272B32] px-6 py-4">
              <h3 className="text-base font-semibold text-white">{title}</h3>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#90949E] hover:bg-[#191C22] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-6">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#272B32] bg-[#121419]/60 py-14 px-6 text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#191C22] border border-[#272B32] flex items-center justify-center text-[#90949E] mb-4">
        <Icon className="w-6 h-6" />
      </div>
      <h4 className="text-base font-semibold text-white mb-1">{title}</h4>
      <p className="text-sm text-[#90949E] max-w-sm mb-5">{description}</p>
      {action}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-[#272B32] bg-[#121419] p-5 animate-pulse space-y-3">
      <div className="h-3 w-24 rounded bg-[#191C22]" />
      <div className="h-7 w-16 rounded bg-[#191C22]" />
      <div className="h-3 w-32 rounded bg-[#191C22]" />
    </div>
  );
}
