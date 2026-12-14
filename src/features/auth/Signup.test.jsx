import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Signup from "./Signup";
afterEach(cleanup);
describe("Sign-in form", () => {
  it("shows the sign-in heading and credential fields", () => {
    render(<Signup initialMode="login" />);
    expect(screen.getByRole("heading", { name: "Log In to Your Portal" })).toBeInTheDocument();
    expect(screen.getByLabelText("Account ID or Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });
  it("shows validation errors when required credentials are missing", async () => {
    const user = userEvent.setup();
    render(<Signup initialMode="login" />);
    await user.click(screen.getByRole("button", { name: "Enter Manager Portal" }));
    expect(screen.getByText("Account ID or email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
  });
  it("passes demo credentials to the authentication callback", async () => {
    const user = userEvent.setup();
    const onAuthenticate = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(<Signup initialMode="login" onAuthenticate={onAuthenticate} onClose={onClose} />);
    await user.click(screen.getByRole("button", { name: /Manager Arvind/ }));
    await user.click(screen.getByRole("button", { name: "Enter Manager Portal" }));
    expect(onAuthenticate).toHaveBeenCalledWith({
      role: "manager",
      identifier: "mcpe@gmail.com",
      password: "password123",
      isSignup: false,
    });
    expect(onClose).toHaveBeenCalledOnce();
  });
});
