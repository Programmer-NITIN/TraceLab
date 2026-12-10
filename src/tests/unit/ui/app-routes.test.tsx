import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import GlobalErrorPage from "@/app/error";
import LabPage, { generateMetadata } from "@/app/labs/[slug]/page";
import NotFoundPage from "@/app/not-found";
import { AppShell } from "@/components/layout/AppShell";

const notFoundMock = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});

vi.mock("next/navigation", () => ({
  usePathname: () => "/labs/sorting",
  notFound: () => notFoundMock(),
}));

describe("App Router Boundaries & Metadata Routes", () => {
  it("renders GlobalErrorPage and invokes reset handler", async () => {
    const user = userEvent.setup();
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const resetFn = vi.fn();

    render(<GlobalErrorPage error={new Error("Simulated failure")} reset={resetFn} />);
    expect(screen.getByText(/Something went wrong loading this lab/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Try Again/i }));
    expect(resetFn).toHaveBeenCalledTimes(1);
    errSpy.mockRestore();
  });

  it("renders NotFoundPage and resolves valid vs invalid dynamic lab routes", async () => {
    render(<NotFoundPage />);
    expect(screen.getByText(/Laboratory or Page Not Found/i)).toBeInTheDocument();

    const validMeta = await generateMetadata({
      params: Promise.resolve({ slug: "cache" }),
      searchParams: Promise.resolve({}),
    });
    expect(validMeta.title).toContain("CPU Cache");

    const invalidMeta = await generateMetadata({
      params: Promise.resolve({ slug: "physics-lab" }),
      searchParams: Promise.resolve({}),
    });
    expect(invalidMeta.title).toBe("Laboratory Not Found");

    const pageEl = await LabPage({
      params: Promise.resolve({ slug: "sorting" }),
      searchParams: Promise.resolve({ stage: "experiment" }),
    });
    render(<AppShell>{pageEl}</AppShell>);
    expect(screen.getByRole("heading", { name: /Sorting Algorithms/i })).toBeInTheDocument();

    await expect(
      LabPage({
        params: Promise.resolve({ slug: "invalid-lab" }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalled();
  });
});
