import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";
import { CompactBreakdown, EmailDraft, type EmailDraftProps } from "./index.js";

describe("CompactBreakdown", () => {
  const items = [{ label: "A", value: 25 }, { label: "B", value: 75 }];
  const names = () => screen.getAllByRole("listitem").map((row) => row.querySelector(".cf-sr-only")!.textContent);

  it("ranks the parts, and gives the total and change in one sentence", () => {
    render(<CompactBreakdown title="Spend" items={items} delta={-3} lowerIsBetter />);
    expect(names()).toEqual(["B: 75, 75%", "A: 25, 25%"]);
    expect(screen.getByRole("status")).toHaveTextContent("Total 100, down 3%");
    expect(screen.getByText("−3%").closest(".cf-badge")).toHaveAttribute("data-tone", "success");
    expect(screen.getByText("Largest: B")).toBeInTheDocument();
  });

  it("rolls to a new period, keeps the colors and drops a missing part", async () => {
    const user = userEvent.setup();
    const onPeriodChange = vi.fn();
    const props = { title: "Spend", periods: [{ id: "7", label: "7d" }, { id: "30", label: "30d" }], onPeriodChange };
    const { container, rerender } = render(<CompactBreakdown {...props} items={items} />);
    await user.click(screen.getByRole("radio", { name: "30d" }));
    expect(onPeriodChange).toHaveBeenCalledWith("30");
    const colorOfA = container.querySelectorAll<HTMLElement>(".cf-cb-bar > span")[1]!.style.getPropertyValue("--cf-shade");
    rerender(<CompactBreakdown {...props} items={[{ label: "A", value: 200 }, { label: "C", value: 100 }]} />);
    // The missing part is out of the list for screen readers at once, and gone when the numbers have settled.
    expect(names().slice(0, 2)).toEqual(["A: 200, 67%", "C: 100, 33%"]);
    await waitFor(() => expect(container.querySelector(".cf-stat-value")).toHaveTextContent("300"));
    expect(container.querySelectorAll("li")).toHaveLength(2);
    expect(container.querySelector<HTMLElement>(".cf-cb-bar > span")!.style.getPropertyValue("--cf-shade")).toBe(colorOfA);
  });

  it("shows the value of the focused part", async () => {
    const { container } = render(<CompactBreakdown title="Spend" items={items} footer={null} />);
    act(() => screen.getAllByRole("listitem")[1]!.focus());
    await waitFor(() => expect(container.querySelector(".cf-stat-value")).toHaveTextContent("25"));
    act(() => screen.getAllByRole("listitem")[1]!.blur());
    await waitFor(() => expect(container.querySelector(".cf-stat-value")).toHaveTextContent("100"));
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<CompactBreakdown title="Spend" items={items} periods={[{ id: "7", label: "7d" }]} delta={0} />);
    expect((await axe.run(container)).violations).toEqual([]);
  });
});

const draft: EmailDraftProps = {
  reference: "POL-1", attachment: "terms.pdf", link: { label: "Policy", href: "https://example.com/p" },
  contacts: [{ id: "a", name: "Ana", email: "ana@example.com" }, { id: "b", name: "Bo", email: "bo@example.com" }],
  tones: [{ id: "f", label: "Friendly", body: (c) => `Hi ${c.name}` }, { id: "s", label: "Short", body: "Short text" }],
};

describe("EmailDraft", () => {
  it("edits the text and sends it with the shortcut", async () => {
    const user = userEvent.setup();
    const onSend = vi.fn();
    render(<EmailDraft {...draft} onSend={onSend} onUndo={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Edit text" }));
    const field = screen.getByRole("textbox", { name: "Email text" });
    expect(field).toHaveFocus();
    await user.type(field, "!");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Edit text" })).toHaveFocus();
    expect(screen.getByText("Hi Ana!")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove terms.pdf" }));
    await user.click(screen.getByText("Hi Ana!"));
    await user.keyboard("{Control>}{Enter}{/Control}");
    expect(onSend).toHaveBeenCalledWith({
      contact: draft.contacts[0], tone: "f", attachment: null, body: "Hi Ana!\n\nPolicy: https://example.com/p",
    });
    expect(screen.getByRole("status")).toHaveTextContent("Email sent to Ana");
    expect(screen.getByRole("button", { name: "Undo" })).toHaveFocus();
  });

  it("keeps an edit with its tone and contact, and resets it", async () => {
    const user = userEvent.setup();
    render(<EmailDraft {...draft} />);
    await user.click(screen.getByRole("button", { name: "Edit text" }));
    await user.type(screen.getByRole("textbox", { name: "Email text" }), ", hello");
    await user.click(screen.getByRole("button", { name: "Finish editing" }));
    await user.click(screen.getByRole("button", { name: "Short" }));
    expect(screen.getByText("Short text")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Friendly" }));
    expect(screen.getByText("Hi Ana, hello")).toBeInTheDocument();

    act(() => screen.getByRole("combobox", { name: "Recipient" }).focus());
    await user.keyboard("{ArrowDown}");
    // The list opens first and takes the focus a moment later.
    await waitFor(() => expect(screen.getByRole("option", { name: /Ana/ })).toHaveFocus());
    await user.keyboard("{ArrowDown}{Enter}");
    expect(await screen.findByText("Hi Bo")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reset text" })).not.toBeInTheDocument();
  });

  it("discards with an undo, and offers no undo for a sent email without a handler", async () => {
    const user = userEvent.setup();
    const onDiscard = vi.fn();
    const { container } = render(<EmailDraft {...draft} onDiscard={onDiscard} onSend={() => {}} />);
    await user.click(screen.getByRole("button", { name: "Discard" }));
    expect(onDiscard).toHaveBeenCalledOnce();
    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("button", { name: "Edit text" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
    expect(container.querySelector(".cf-emd-receipt")).toHaveFocus();
  });

  it("brings the draft back when sending fails", async () => {
    const user = userEvent.setup();
    render(<EmailDraft {...draft} onSend={() => Promise.reject(new Error("offline"))} />);
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not send");
    expect(screen.getByRole("button", { name: "Send" })).toHaveFocus();

    // The text field cannot keep the focus while the email is on its way.
    await user.click(screen.getByRole("button", { name: "Edit text" }));
    const field = screen.getByRole("textbox", { name: "Email text" });
    act(() => field.blur());
    fireEvent.keyDown(field, { key: "Enter", metaKey: true });
    await waitFor(() => expect(field).toHaveFocus());
  });

  it("has no accessibility violations", async () => {
    const user = userEvent.setup();
    const { container } = render(<EmailDraft {...draft} onSend={() => {}} onUndo={() => {}} status="Due" amount="€1" agent="Bot" />);
    expect((await axe.run(container)).violations).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Edit text" }));
    expect((await axe.run(container)).violations).toEqual([]);
    await user.click(screen.getByRole("button", { name: /^Send/ }));
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
