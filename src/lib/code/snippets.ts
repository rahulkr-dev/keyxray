// Original snippets for code mode, written for this app. Each is short enough to type
// in a minute or two and leans on the symbols programmers type all day.

export type CodeLanguage = 'javascript' | 'typescript' | 'python' | 'go' | 'rust' | 'sql';

export const LANGUAGES: readonly { id: CodeLanguage; name: string }[] = [
	{ id: 'javascript', name: 'JavaScript' },
	{ id: 'typescript', name: 'TypeScript' },
	{ id: 'python', name: 'Python' },
	{ id: 'go', name: 'Go' },
	{ id: 'rust', name: 'Rust' },
	{ id: 'sql', name: 'SQL' }
];

export interface Snippet {
	language: CodeLanguage;
	title: string;
	code: string;
}

export const SNIPPETS: readonly Snippet[] = [
	{
		language: 'javascript',
		title: 'Debounce',
		code: `function debounce(fn, waitMs) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}`
	},
	{
		language: 'javascript',
		title: 'Group by key',
		code: `const groupBy = (items, key) =>
  items.reduce((groups, item) => {
    const value = item[key];
    (groups[value] ??= []).push(item);
    return groups;
  }, {});

const byCity = groupBy(people, 'city');`
	},
	{
		language: 'javascript',
		title: 'Fetch with retry',
		code: `async function fetchJson(url, attempts = 3) {
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(\`HTTP \${res.status}\`);
      return await res.json();
    } catch (err) {
      if (i === attempts) throw err;
    }
  }
}`
	},
	{
		language: 'typescript',
		title: 'A typed result',
		code: `type Result<T, E = Error> =
  | { ok: true; value: T }
  | { ok: false; error: E };

function parsePort(input: string): Result<number> {
  const port = Number(input);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { ok: false, error: new Error(\`Bad port: \${input}\`) };
  }
  return { ok: true, value: port };
}`
	},
	{
		language: 'typescript',
		title: 'An event emitter',
		code: `class Emitter<Events extends Record<string, unknown[]>> {
  #handlers: { [E in keyof Events]?: ((...args: Events[E]) => void)[] } = {};

  on<E extends keyof Events>(event: E, handler: (...args: Events[E]) => void) {
    (this.#handlers[event] ??= []).push(handler);
  }

  emit<E extends keyof Events>(event: E, ...args: Events[E]) {
    this.#handlers[event]?.forEach((handler) => handler(...args));
  }
}`
	},
	{
		language: 'typescript',
		title: 'Least recently used cache',
		code: `export class LruCache<K, V> {
  private map = new Map<K, V>();

  constructor(private readonly limit: number) {}

  get(key: K): V | undefined {
    const value = this.map.get(key);
    if (value !== undefined) {
      this.map.delete(key);
      this.map.set(key, value);
    }
    return value;
  }
}`
	},
	{
		language: 'python',
		title: 'Word counts',
		code: `from collections import Counter

def top_words(text: str, n: int = 10) -> list[tuple[str, int]]:
    words = [w.strip(".,;:!?").lower() for w in text.split()]
    counts = Counter(w for w in words if w)
    return counts.most_common(n)

for word, count in top_words(open("book.txt").read()):
    print(f"{word:>12} {count}")`
	},
	{
		language: 'python',
		title: 'A data class',
		code: `from dataclasses import dataclass, field

@dataclass(order=True)
class Task:
    priority: int
    name: str = field(compare=False)
    tags: list[str] = field(default_factory=list, compare=False)

    def label(self) -> str:
        return f"[{self.priority}] {self.name} ({', '.join(self.tags)})"`
	},
	{
		language: 'python',
		title: 'Binary search',
		code: `def search(items: list[int], target: int) -> int:
    lo, hi = 0, len(items) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if items[mid] == target:
            return mid
        if items[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1`
	},
	{
		language: 'go',
		title: 'An HTTP handler',
		code: `func health(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
}`
	},
	{
		language: 'go',
		title: 'Workers and a channel',
		code: `func process(jobs []int) []int {
	results := make(chan int, len(jobs))
	var wg sync.WaitGroup
	for _, job := range jobs {
		wg.Add(1)
		go func(n int) {
			defer wg.Done()
			results <- n * n
		}(job)
	}
	wg.Wait()
	close(results)
	return collect(results)
}`
	},
	{
		language: 'go',
		title: 'Wrapping errors',
		code: `func loadConfig(path string) (*Config, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("reading %s: %w", path, err)
	}
	var cfg Config
	if err := yaml.Unmarshal(data, &cfg); err != nil {
		return nil, fmt.Errorf("parsing %s: %w", path, err)
	}
	return &cfg, nil
}`
	},
	{
		language: 'rust',
		title: 'Matching an enum',
		code: `enum Shape {
    Circle { radius: f64 },
    Rect { width: f64, height: f64 },
}

fn area(shape: &Shape) -> f64 {
    match shape {
        Shape::Circle { radius } => std::f64::consts::PI * radius * radius,
        Shape::Rect { width, height } => width * height,
    }
}`
	},
	{
		language: 'rust',
		title: 'Iterators',
		code: `fn longest_words(text: &str, n: usize) -> Vec<&str> {
    let mut words: Vec<&str> = text
        .split_whitespace()
        .filter(|w| w.chars().all(char::is_alphabetic))
        .collect();
    words.sort_by_key(|w| std::cmp::Reverse(w.len()));
    words.dedup();
    words.into_iter().take(n).collect()
}`
	},
	{
		language: 'rust',
		title: 'The question mark',
		code: `use std::{fs, io};

fn line_count(path: &str) -> Result<usize, io::Error> {
    let text = fs::read_to_string(path)?;
    Ok(text.lines().filter(|line| !line.trim().is_empty()).count())
}

fn main() -> Result<(), io::Error> {
    println!("{} lines", line_count("notes.txt")?);
    Ok(())
}`
	},
	{
		language: 'sql',
		title: 'Top customers',
		code: `SELECT c.name, SUM(o.total) AS spent
FROM customers AS c
JOIN orders AS o ON o.customer_id = c.id
WHERE o.created_at >= DATE '2026-01-01'
GROUP BY c.name
HAVING SUM(o.total) > 1000
ORDER BY spent DESC
LIMIT 10;`
	},
	{
		language: 'sql',
		title: 'A running total',
		code: `SELECT
  day,
  revenue,
  SUM(revenue) OVER (ORDER BY day) AS running_total,
  AVG(revenue) OVER (
    ORDER BY day ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
  ) AS weekly_average
FROM daily_sales
ORDER BY day;`
	},
	{
		language: 'sql',
		title: 'Creating a table',
		code: `CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  wpm NUMERIC(5, 1) CHECK (wpm >= 0),
  notes TEXT
);

CREATE INDEX sessions_user_started ON sessions (user_id, started_at DESC);`
	}
];

/** A random snippet in `language`, other than `previous` when there's a choice. */
export function pickSnippet(
	language: CodeLanguage,
	random: () => number,
	previous?: Snippet
): Snippet {
	const pool = SNIPPETS.filter((s) => s.language === language && s !== previous);
	return pool[Math.floor(random() * pool.length)];
}
