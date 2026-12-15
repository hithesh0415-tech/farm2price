export function Farm2PriceLogo({
  variant = 'light-bg',
  size = 'md',
}: {
  variant?: 'light-bg' | 'dark-bg';
  size?: 'sm' | 'md' | 'lg';
}) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 48 48"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="48" height="48" rx="14" fill={variant === 'dark-bg' ? '#1E4D3B' : '#12372A'} />
        {/* Agricultural Leaf */}
        <path
          d="M12 31C12 18.5 21 11 33 11C33 23 25.5 32 14.5 32C13.6 32 12.8 31.6 12 31Z"
          fill="#43A047"
        />
        <path
          d="M13 33C17.5 26 23 20.5 31 14"
          stroke="#FAF8F2"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Market Price Tag / Rupee Coin Symbol */}
        <circle cx="33" cy="31" r="9.5" fill="#F4C430" stroke="#12372A" strokeWidth="2" />
        <path
          d="M29.8 27.5H36.2M29.8 30.2H36.2M31.2 27.5C33.1 27.5 34.4 28.5 34.4 30C34.4 31.6 33 32.5 30.8 32.5L35 36.2"
          stroke="#12372A"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={`${textSize} font-extrabold tracking-tight ${
            variant === 'dark-bg' ? 'text-white' : 'text-[#12372A]'
          }`}
        >
          Farm<span className={variant === 'dark-bg' ? 'text-[#F4C430]' : 'text-[#2E7D32]'}>2Price</span>
        </span>
        <span
          className={`text-[10px] font-semibold tracking-wider uppercase mt-0.5 ${
            variant === 'dark-bg' ? 'text-[#C8E6C9]' : 'text-[#436850]'
          }`}
        >
          Karnataka APMC
        </span>
      </div>
    </div>
  );
}
