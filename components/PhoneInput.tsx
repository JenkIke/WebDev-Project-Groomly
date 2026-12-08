/*
 * File: components/PhoneInput.tsx
 * Author: Harderick Dhillon (STAX OVERFLOWERS)
 * Date: 2026-12-05
 * Description: The phone number box used on every form (client form and
 * Settings). It is two inputs side by side: a small country code box with a
 * "+" in front (default 1, for Canada and the US) and the phone number box.
 * The phone box only accepts digits, stops at 10 of them, and puts the
 * dashes in while you type ("4035550123" shows as "403-555-0123"). The
 * parent form keeps both values; this component only formats what's typed.
 */
"use client";

import { Input } from "@/components/ui/input";
import { formatPhoneInput, PHONE_DIGITS } from "@/lib/clients";

type PhoneInputProps = {
  id: string; // goes on the phone box, so the form's <label htmlFor> points at it
  countryCode: string;
  phone: string;
  onCountryCodeChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  invalid?: boolean; // red border when the form found a problem
  disabled?: boolean;
  className?: string; // extra classes for both boxes, e.g. "h-10" for tablets
};

export function PhoneInput({
  id,
  countryCode,
  phone,
  onCountryCodeChange,
  onPhoneChange,
  invalid,
  disabled,
  className = "",
}: PhoneInputProps) {
  return (
    <div className="flex gap-2">
      {/* Country code: the "+" is drawn on top of the box (absolute), so the
          saved value stays just the digits, e.g. "1" */}
      <div className="relative w-16 shrink-0">
        <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-sm text-muted-foreground">
          +
        </span>
        <Input
          id={`${id}-country`}
          aria-label="Country code"
          inputMode="numeric" // number keypad on phones and tablets
          maxLength={3}
          value={countryCode}
          // Digits only: typing "a" or "+" is ignored
          onChange={(event) => onCountryCodeChange(event.target.value.replace(/\D/g, "").slice(0, 3))}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          className={`pl-5 ${className}`}
          autoComplete="tel-country-code"
        />
      </div>

      {/* Phone number: formatPhoneInput keeps digits only, max 10, and adds
          the dashes. maxLength 12 = 10 digits + 2 dashes. */}
      <Input
        id={id}
        type="tel"
        inputMode="numeric"
        placeholder="403-555-0123"
        maxLength={PHONE_DIGITS + 2}
        value={phone}
        onChange={(event) => onPhoneChange(formatPhoneInput(event.target.value))}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        className={className}
        autoComplete="tel-national"
      />
    </div>
  );
}
