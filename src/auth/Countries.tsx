import { useRef, useState } from "react";
import { CheckIcon, MagnifyingGlassIcon, XCircleIcon } from "@phosphor-icons/react";

export const countries = [
  { name: "Philippines", dial: "+63", format: /^9\d{9}$/ },
  { name: "Australia", dial: "+61", format: /^4\d{8}$/ },
  { name: "Canada", dial: "+1", format: /^[2-9]\d{9}$/ },
  { name: "China", dial: "+86", format: /^1\d{10}$/ },
  { name: "Hong Kong", dial: "+852", format: /^[2-9]\d{7}$/ },
  { name: "India", dial: "+91", format: /^[6-9]\d{9}$/ },
  { name: "Indonesia", dial: "+62", format: /^8\d{8,11}$/ },
  { name: "Japan", dial: "+81", format: /^[789]0\d{8}$/ },
  { name: "Malaysia", dial: "+60", format: /^1\d{8,9}$/ },
  { name: "Singapore", dial: "+65", format: /^[89]\d{7}$/ },
  { name: "South Korea", dial: "+82", format: /^1\d{8,9}$/ },
  { name: "Thailand", dial: "+66", format: /^[689]\d{8}$/ },
  { name: "United Kingdom", dial: "+44", format: /^7\d{9}$/ },
  { name: "United States", dial: "+1", format: /^[2-9]\d{9}$/ },
  { name: "Vietnam", dial: "+84", format: /^[35789]\d{8}$/ },
];
type Country = typeof countries[number];

export function Countries({ current, select }: { current: Country; select: (country: Country) => void }) {
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const keyword = query.trim().toLowerCase();
  const matches = countries.filter(country =>
    country.name.toLowerCase().includes(keyword) || country.dial.includes(keyword));
  return (
    <>
      <div className="login-field country-search">
        <MagnifyingGlassIcon size={19} />
        <input ref={search} type="search" placeholder="Search country or code" aria-label="Search country or code"
          value={query} onChange={event => setQuery(event.target.value)} autoComplete="off" />
        {query && <button aria-label="Clear search" onClick={() => {
          setQuery("");
          search.current?.focus();
        }}><XCircleIcon weight="fill" size={19} /></button>}
      </div>
      <div className="countries scroll">
        {matches.length ? matches.map(country =>
          <button key={country.name} aria-pressed={country === current} onClick={() => select(country)}>
            {country.name}
            {country === current && <CheckIcon size={17} weight="bold" />}
            <span>{country.dial}</span>
          </button>
        ) : <p role="status">No matches found</p>}
      </div>
    </>
  );
}
