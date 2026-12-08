"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";

export const SPRING_TACTILE = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const SPRING_GENTLE = {
  type: "spring" as const,
  stiffness: 280,
  damping: 28,
};

export const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

export function DeskSpread({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.32, ease: EASE_EDITORIAL }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerList({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.035,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      layout
      variants={{
        hidden: { opacity: 0, y: 8 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.28, ease: EASE_EDITORIAL },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function TactileCheckbox({
  checked,
  onChange,
  accentColor = "#D99B38",
  size = 18,
}: {
  checked: boolean;
  onChange: () => void;
  accentColor?: string;
  size?: number;
}) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      whileTap={{ scale: 0.84 }}
      whileHover={{ scale: 1.06 }}
      transition={SPRING_TACTILE}
      style={{
        width: size,
        height: size,
        borderColor: checked ? accentColor : "rgba(243, 239, 230, 0.28)",
        backgroundColor: checked ? accentColor : "transparent",
      }}
      className="relative shrink-0 rounded-[5px] border transition-colors duration-200 flex items-center justify-center cursor-pointer"
    >
      <svg
        width={size * 0.65}
        height={size * 0.65}
        viewBox="0 0 12 10"
        fill="none"
        className="overflow-visible"
      >
        <motion.path
          d="M1.5 5.2L4.5 8.2L10.5 1.8"
          stroke="#111110"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{
            pathLength: checked ? 1 : 0,
            opacity: checked ? 1 : 0,
          }}
          transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
        />
      </svg>
    </motion.button>
  );
}

export function SlideDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  widthClass = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  widthClass?: string;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-[3px]"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={SPRING_GENTLE}
            className={`relative z-10 h-full w-full ${widthClass} bg-[#161513] hairline-l flex flex-col shadow-2xl`}
          >
            <div className="px-6 py-5 hairline-b flex items-start justify-between gap-4">
              <div>
                {subtitle && (
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9E988E] mb-1">
                    {subtitle}
                  </p>
                )}
                <h2 className="font-serif text-3xl tracking-tight text-[#F3EFE6]">
                  {title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-2.5 py-1 rounded-md font-mono text-xs text-[#9E988E] hover:text-[#F3EFE6] hover:bg-[#24221F] transition-colors cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ModalSheet({
  open,
  onClose,
  children,
  maxWidth = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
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
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-[3px]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={SPRING_TACTILE}
            className={`relative z-10 w-full ${maxWidth} rounded-2xl bg-[#181715] hairline-all shadow-2xl overflow-hidden`}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
