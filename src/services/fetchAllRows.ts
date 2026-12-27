const PAGE = 1000;

/**
 * Reads every row of a query. Supabase caps one response at 1,000 rows and
 * says nothing about the rest, which silently dropped a long history's oldest
 * rows. `page` must apply a stable order (end it with a unique column).
 */
export async function fetchAllRows<T = any>(
	page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>,
): Promise<{ data: T[] | null; error: any }> {
	const rows: T[] = [];
	for (let from = 0; ; from += PAGE) {
		const { data, error } = await page(from, from + PAGE - 1);
		if (error) return { data: null, error };
		rows.push(...(data ?? []));
		if (!data || data.length < PAGE) return { data: rows, error: null };
	}
}
