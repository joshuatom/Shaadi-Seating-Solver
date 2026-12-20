// @vitest-environment jsdom
import React from "react";
import { render, screen, fireEvent, waitFor, within, act, cleanup } from "@testing-library/react";
import { vi, test, expect, afterEach } from "vitest";
vi.mock("../src/hall/Hall.jsx", () => ({ default: () => null }));
import App from "../src/App.jsx";

afterEach(() => { cleanup(); localStorage.clear(); });

test("full planner flow", { timeout: 60000 }, async () => {
  render(<App />);
  fireEvent.click(screen.getByText("Open the 2D chart"));
  // run the solver
  fireEvent.click(screen.getByRole("button", { name: /Run solver/ }));
  await waitFor(() => expect(screen.getByText(/All hard rules satisfied/)).toBeTruthy(), { timeout: 8000 });
  expect(screen.getByText(/feuding pairs seated apart/)).toBeTruthy();

  // next late RSVP (Tripathi) then the Menon family
  fireEvent.click(screen.getByRole("button", { name: /Next late RSVP/ }));
  await waitFor(() => expect(screen.getByText(/guests? moved|No existing guest had to move/)).toBeTruthy(), { timeout: 8000 });
  await waitFor(() => expect(screen.getByRole("button", { name: /Next late RSVP/ }).disabled).toBe(false), { timeout: 5000 });
  fireEvent.click(screen.getByRole("button", { name: /Next late RSVP/ }));
  await waitFor(() => expect(screen.getByRole("button", { name: /Next late RSVP/ }).disabled).toBe(true), { timeout: 8000 });

  // undo restores the previous plan
  fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  await waitFor(() => expect(screen.getByRole("button", { name: /Next late RSVP/ }).disabled).toBe(false));

  // other tabs render
  for (const tab of ["Guests", "Tables", "Rules", "Share"]) {
    fireEvent.click(screen.getByRole("tab", { name: tab }));
    expect(screen.getByRole("tab", { name: tab }).getAttribute("aria-selected")).toBe("true");
  }

  // guests tab: cancel a guest's RSVP, then the Plan tab offers to apply it
  fireEvent.click(screen.getByRole("tab", { name: "Guests" }));
  fireEvent.change(screen.getByLabelText("RSVP of Dadaji Sharma"), { target: { value: "no" } });
  fireEvent.click(screen.getByRole("tab", { name: "Plan" }));
  expect(screen.getByRole("button", { name: /Apply 1 RSVP change/ })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Apply 1 RSVP change/ }));
  await waitFor(() => expect(screen.getByText(/No existing guest had to move/)).toBeTruthy(), { timeout: 8000 });
});

test("csv import replaces the list and clears the plan", async () => {
  render(<App />);
  fireEvent.click(screen.getByText("Open the 2D chart"));
  fireEvent.click(screen.getByRole("tab", { name: "Guests" }));
  fireEvent.click(screen.getByText(/Import a guest list/));
  fireEvent.change(screen.getByLabelText("Pasted guest list"), { target: { value: "name,family,rsvp\nAsha Rao,Rao,yes\nVikram Rao,Rao,yes\nMeera Nair,Nair,yes" } });
  fireEvent.click(screen.getByRole("button", { name: "Import pasted" }));
  expect(screen.getByText(/Imported 3 guests/)).toBeTruthy();
  fireEvent.click(screen.getByRole("tab", { name: "Plan" }));
  expect(screen.getByText(/3 confirmed guests/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Run solver/ }));
  await waitFor(() => expect(screen.getByText(/All hard rules satisfied/)).toBeTruthy(), { timeout: 8000 });
});

test("tables tab: add and auto warmth", async () => {
  render(<App />);
  fireEvent.click(screen.getByText("Open the 2D chart"));
  fireEvent.click(screen.getByRole("tab", { name: "Tables" }));
  expect(screen.getByText(/6 tables, 48 seats/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Add table" }));
  expect(screen.getByText(/7 tables, 56 seats/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/Work out warmth/));
  fireEvent.click(screen.getByRole("button", { name: "Add table" }));
  expect(screen.getByText(/8 tables, 64 seats/)).toBeTruthy();
});

test("rules tab: add a pair", async () => {
  render(<App />);
  fireEvent.click(screen.getByText("Open the 2D chart"));
  fireEvent.click(screen.getByRole("tab", { name: "Rules" }));
  const [first] = screen.getAllByLabelText("First guest");
  const [second] = screen.getAllByLabelText("Second guest");
  fireEvent.change(first, { target: { value: "g1" } });
  fireEvent.change(second, { target: { value: "g2" } });
  fireEvent.click(screen.getAllByRole("button", { name: "Add" })[0]);
  expect(screen.getAllByText(/Dadaji Sharma and Dadiji Sharma/).length).toBeGreaterThan(0);
});
