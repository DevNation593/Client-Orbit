import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { signIn } from "@/test/api";
import ProfilePage from "./page";

it("shows the role of the current user", () => {
  signIn({ role: { id: 3, name: "Ventas" } });
  render(<ProfilePage />);
  expect(screen.getByText("Ventas")).toBeInTheDocument();
});

it("does not claim a role when the API sends none", () => {
  signIn();
  render(<ProfilePage />);
  expect(screen.queryByText(/administrador/i)).not.toBeInTheDocument();
});
