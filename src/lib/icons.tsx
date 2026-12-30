import type { SVGProps } from "react";

function icon(path: string) {
  return function Icon(props: SVGProps<SVGSVGElement>) {
    return (
      <svg
        viewBox="0 0 16 16"
        width="1em"
        height="1em"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...props}
      >
        <path d={path} />
      </svg>
    );
  };
}

export const CheckIcon = icon("M3.5 8.5l3 3 6-7");
export const MinusIcon = icon("M4 8h8");
export const PlusIcon = icon("M8 3.5v9M3.5 8h9");
export const CloseIcon = icon("M4.5 4.5l7 7M11.5 4.5l-7 7");
export const ChevronDownIcon = icon("M4.5 6.5L8 10l3.5-3.5");
export const ChevronRightIcon = icon("M6.5 4.5L10 8l-3.5 3.5");
export const ChevronLeftIcon = icon("M9.5 4.5L6 8l3.5 3.5");
export const ArrowUpIcon = icon("M8 12.5v-9M4.5 7L8 3.5 11.5 7");
export const ArrowDownIcon = icon("M8 3.5v9M4.5 9L8 12.5 11.5 9");
export const CopyIcon = icon("M6 6h6.5v6.5H6zM10 6V3.5H3.5V10H6");
export const EyeIcon = icon("M1.8 8S4 3.8 8 3.8 14.2 8 14.2 8 12 12.2 8 12.2 1.8 8 1.8 8zM8 9.7a1.7 1.7 0 100-3.4 1.7 1.7 0 000 3.4z");
export const EyeOffIcon = icon("M3 3l10 10M6.2 4.1A6 6 0 018 3.8c4 0 6.2 4.2 6.2 4.2a11 11 0 01-1.7 2.2M9.6 11.9a6 6 0 01-1.6.3C4 12.2 1.8 8 1.8 8a11 11 0 012.3-2.8");
export const MoreIcon = icon("M3.5 8h.01M8 8h.01M12.5 8h.01");
export const PencilIcon = icon("M10.6 3.4l2 2-6.9 6.9-2.7.7.7-2.7zM9.2 4.8l2 2");
export const PaperclipIcon = icon("M12.6 7.6l-4.9 4.9a3 3 0 01-4.2-4.2l5.3-5.3a2 2 0 012.8 2.8l-5.2 5.2a1 1 0 01-1.4-1.4l4.6-4.6");
