import React from 'react';
import Tomato from './Tomato.jsx';

/**
 * dayGLANCE text wordmark — replaces the drawn logotype SVGs.
 *
 * "day" renders in a neutral gray that adapts to the theme; "GLANCE" is
 * italic brand orange. Uses the self-hosted Lora serif (see the @font-face
 * rules in index.css). Scale is controlled by the font-size passed via
 * `className` (e.g. "text-4xl"), mirroring how the old <img> used height
 * utilities. Pass `dayClassName` to override the "day" color (e.g. make it
 * white on a dark surface).
 */
export default function Wordmark({ className = '', darkMode = false, dayClassName }) {
  const dayColor = dayClassName ?? (darkMode ? 'text-gray-200' : 'text-stone-600');
  return (
    <span className={`inline-flex items-center font-brand leading-none tracking-tight whitespace-nowrap select-none ${className}`}>
      <Tomato className="mr-[0.15em] h-[1em] w-[1em] shrink-0"/>
      <span className={`font-medium ${dayColor}`}>day</span>
      <span className="font-bold italic text-[#d74534] dark:text-[#ff9079]">GLANCE</span>
    </span>
  );
}
