import { jest } from '@jest/globals';

jest.unstable_mockModule('../repositories/profilesRepository.js', () => ({
  getAll: jest.fn(),
  findById: jest.fn(),
  findByOwner: jest.fn(),
  create: jest.fn(),
  updateById: jest.fn(),
  removeById: jest.fn(),
}));

jest.unstable_mockModule('../repositories/usersRepository.js', () => ({
  findByEmail: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
}));

const { createProfile } = await import('../services/profilesService.js');
const profilesRepository = await import('../repositories/profilesRepository.js');

const user = { id: 'user1-id' };
const profile = { name: 'Sam', age: '20', yearsPlayed: '3', availability: 'Weekends' };

beforeEach(() => {
  jest.resetAllMocks();
  profilesRepository.create.mockImplementation((data) => ({ id: 'new-id', ...data }));
});

test('createProfile works when the user does not have a profile yet', async () => {
  profilesRepository.findByOwner.mockResolvedValueOnce(null);
  const result = await createProfile(profile, user);
  expect(result.ok).toBe(true);
  expect(result.value.ownerId).toBe('user1-id');
  expect(profilesRepository.findByOwner).toHaveBeenCalledWith('user1-id');
});

test('createProfile returns 409 when the user already has a profile', async () => {
  profilesRepository.findByOwner.mockResolvedValueOnce({ _id: 'old-id', name: 'Sam', ownerId: 'user1-id' });
  const result = await createProfile(profile, user);
  expect(result.ok).toBe(false);
  expect(result.error.status).toBe(409);
  expect(profilesRepository.create).not.toHaveBeenCalled();
});

test('createProfile does not check for an existing profile when the form is invalid', async () => {
  const result = await createProfile({ ...profile, name: '' }, user);
  expect(result.ok).toBe(false);
  expect(result.error.status).toBe(400);
  expect(profilesRepository.findByOwner).not.toHaveBeenCalled();
});
