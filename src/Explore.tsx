import { useLayoutEffect, useRef, useState } from "react";
import { MagnifyingGlassIcon, SlidersHorizontalIcon, XCircleIcon } from "@phosphor-icons/react";
import { PageHeader, Tabs } from "./components";
import { categories, collections, type Category, type Drama } from "./data";
import { DramaCard } from "./details/DramaCard";
import { DramaPage } from "./details/DramaPage";
import { BoostRanking, Rank } from "./explore/BoostRanking";
import { useBoostRanking } from "./explore/useBoostRanking";
import { allFilters, FilterSheet } from "./explore/Filters";
import { useCovered, useHub } from "./hub/Hub";
import "./explore.css";

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/[’']/g, "").replace(/[-\s]+/g, " ");
}

export function Explore() {
  const [category, setCategory] = useState<Category>(categories[0]);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(allFilters);
  const { genre, status } = filters;
  const filtered = genre !== "All" || status !== "All";
  const { push } = useHub();
  const covered = useCovered();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const offsets = useRef<Partial<Record<Category, number>>>({});
  const keyword = normalize(query);
  const boosted = useBoostRanking();
  const results = (category === "Most Boosted" ? boosted : collections[category])
    .map((drama, index) => ({ drama, rank: index + 1 }))
    .filter(({ drama }) =>
      (genre === "All" || drama.genre === genre) &&
      (status === "All" || status === (drama.ongoing ? "Ongoing" : "Completed")) &&
      (!keyword || [drama.title, ...drama.aliases].some(name => normalize(name).includes(keyword)))
    );

  // Only a different result set invalidates the saved position of each tab.
  useLayoutEffect(() => {
    offsets.current = {};
    list.current!.scrollTop = 0;
  }, [genre, status, keyword]);

  useLayoutEffect(() => {
    list.current!.scrollTop = offsets.current[category] ?? 0;
  }, [category]);

  function select(next: Category) {
    offsets.current[category] = list.current!.scrollTop;
    setCategory(next);
  }
  function open(drama: Drama) {
    push(<DramaPage drama={drama} />);
  }

  return (
    <div className="explore-browser" hidden={covered}>
      <div className="explore-header">
        <PageHeader>
          <div className="search" onClick={() => input.current?.focus()}>
            <MagnifyingGlassIcon size={18} />
            <input ref={input} type="search" autoComplete="off" spellCheck={false} enterKeyHint="search"
              placeholder="Search dramas" aria-label="Search dramas" value={query}
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }} />
            {query &&
              <button aria-label="Clear search" onClick={() => setQuery("")}>
                <XCircleIcon size={18} weight="fill" />
              </button>}
          </div>
          <button className="icon-button filter-toggle" aria-haspopup="dialog" data-selected={filtered}
            aria-description={filtered ? [genre, status].filter(value => value !== "All").join(", ") : undefined}
            onClick={() => push(<FilterSheet initial={filters} apply={setFilters} />, { modal: true })}>
            <SlidersHorizontalIcon size={20} weight={filtered ? "fill" : "regular"} />
            Filters
          </button>
        </PageHeader>
        <Tabs current={category} select={select} />
      </div>
      <div className="scroll" ref={list}>
        {!results.length ?
          <div className="empty-results">
            <h2 role="status">No dramas found</h2>
            <p>Try another keyword or genre.</p>
            <button onClick={() => { setFilters(allFilters); setQuery(""); }}>Clear filters</button>
          </div> :
          category === "Most Boosted" ? <BoostRanking results={results} open={open} /> :
          <ul className="catalog">
            {results.map(({ drama, rank }) =>
              <li key={drama.id}>
                <DramaCard drama={drama} explore onClick={() => open(drama)}>
                  {category === "Trending" && <Rank rank={rank} badge />}
                </DramaCard>
              </li>)}
          </ul>}
      </div>
    </div>
  );
}
