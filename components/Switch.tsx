/*
 * File: components/Switch.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: The blue on/off switch used on the Settings page and on a
 * client's page (reminder emails). One click flips it. It's a <button> with
 * role="switch" and aria-checked, so screen readers announce it as an on/off
 * control. The track is blue when on and grey when off, and the white knob
 * slides right when on. 48x28px, big enough to tap on a tablet.
 */
"use client";

type SwitchProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
  disabled?: boolean;
  label?: string; // read out by screen readers when there's no <label> for it
};

export function Switch({ checked, onChange, id, disabled, label }: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-blue-600/40 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-blue-600" : "bg-gray-300"
      }`}
    >
      <span
        className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </button>
  );
}
