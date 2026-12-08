import { expect, jest } from "@jest/globals";

jest.unstable_mockModule("../repositories/usersRepository.js", () => ({
  findByEmail: jest.fn((data) => ({ _id: "fake-id", ...data })),
  findById: jest.fn(),
  create: jest.fn((data) => ({ _id: "fake-id", ...data })),
}));

const { signup, login } = await import("../services/authService.js");
const usersRepository = await import("../repositories/usersRepository.js");

test("signup returns 400 when email is missing", async () => {
  const result = await signup({ email: "validemail@gmail.com" });
  expect(result.ok).toBe(false);
  expect(result.error.status).toBe(400);
});

test("signup returns 400 when password is missing", async () => {
  const result = await signup({ password: "12345abcde" });
  expect(result.ok).toBe(false);
  expect(result.error.status).toBe(400);
});

test("signup returns 400 when the password is under 8 characters", async () => {
  const result = await signup({ email: "validemail@gmail.com", password: "a" });
  expect(result.ok).toBe(false);
  expect(result.error.status).toBe(400);
});

test("signup returns 409 when the email already exists", async () => {
  usersRepository.findByEmail.mockResolvedValueOnce({
    email: "validemail@gmail.com",
    passwordHash: "hash",
  });

  const result = await signup({
    email: "validemail@gmail.com",
    password: "12345abcde",
  });
  expect(result.ok).toBe(false);
  expect(result.error.status).toBe(409);
  expect(usersRepository.create).not.toHaveBeenCalled();
});

test("signup always makes the user a member even if role admin is sent", async () => {
  usersRepository.findByEmail.mockResolvedValueOnce();

  const result = await signup({
    email: "validemail@gmail.com",
    password: "12345abcde",
    role: "admin",
  });

  expect(result.ok).toBe(true);
  expect(result.value.role).toBe("member");
  expect(usersRepository.create).toHaveBeenCalledWith(     
    expect.objectContaining({ role: "member" }),
  );
});

test("login returns 401 for a wrong password", async () => {
  usersRepository.findByEmail.mockResolvedValueOnce({
    email: "validemail@gmail.com",
    passwordHash: "not-the-hash",
  });

  const result = await login({
    email: "validemail@gmail.com",
    password: "12345abcde",
  });

  expect(result.ok).toBe(false);
  expect(result.error.status).toBe(401);
});

test("login returns 401 for an email that does not exist", async () => {
  usersRepository.findByEmail.mockResolvedValueOnce();

  const result = await login({
    email: "validemail@gmail.com",
    password: "12345abcde",
  });

  expect(result.ok).toBe(false);
  expect(result.error.status).toBe(401);
});

test("signup result does not include the password hash", async () => {
  usersRepository.findByEmail.mockResolvedValueOnce();

  const result = await signup({
    email: "validemail@gmail.com",
    password: "12345abcde",
  });

  expect(result.ok).toBe(true);
  expect(result.value.passwordHash).toBeUndefined();
});

test("login result does not include the password hash", async () => {
  usersRepository.findByEmail.mockResolvedValueOnce({
    _id: "fake-id",
    email: "validemail@gmail.com",
    passwordHash:
      "$2b$10$khtHa9yhlBBHFKvyENLNGOZOcRsGTT1EolbuQVf/ZDsjdPYYiwUcK",
  });

  const result = await login({
    email: "validemail@gmail.com",
    password: "12345abcde",
  });

  expect(result.ok).toBe(true);
  expect(result.value.passwordHash).toBeUndefined();
});
