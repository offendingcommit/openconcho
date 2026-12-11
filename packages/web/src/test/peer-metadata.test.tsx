import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { expect, it, vi } from "vitest";
import { usePeer } from "@/api/queries";
import { saveStore } from "@/lib/config";

const { httpFetch } = vi.hoisted(() => ({ httpFetch: vi.fn() }));
vi.mock("@/lib/http", () => ({ httpFetch }));

it("preserves saved metadata when looking up an existing peer", async () => {
	const existing = { display_name: "Fixture Name", note: "Keep this" };
	let stored: Record<string, unknown> = existing;

	httpFetch.mockImplementation(async (input: Request | string, init?: RequestInit) => {
		const request = typeof input === "string" ? new Request(input, init) : input;
		if (
			request.method !== "POST" ||
			!new URL(request.url).pathname.endsWith("/v3/workspaces/fixture-workspace/peers")
		) {
			throw new Error("Unexpected request in peer lookup");
		}
		const body = (await request.json()) as { id: string; metadata?: Record<string, unknown> };
		// Honcho treats supplied metadata as a replacement, not a merge.
		if (body.metadata !== undefined) stored = body.metadata;

		return Response.json({ id: body.id, metadata: stored });
	});

	saveStore({
		activeId: "fixture",
		instances: [{ id: "fixture", name: "Fixture", baseUrl: "https://fixture.invalid", token: "" }],
	});
	const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	const wrapper = ({ children }: PropsWithChildren) => (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
	const { result } = renderHook(() => usePeer("fixture-workspace", "fixture-peer"), { wrapper });

	await waitFor(() => expect(result.current.data?.metadata).toEqual(existing));
});
