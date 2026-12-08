import { jest } from '@jest/globals';

jest.unstable_mockModule('../repositories/profilesRepository.js', () => ({
  getAll: jest.fn(),
  findById: jest.fn(),
  findByOwner: jest.fn(),
  create: jest.fn((data) => ({ id: 'fake-id', ...data })),
  updateById: jest.fn(),
  removeById: jest.fn(),
}));

jest.unstable_mockModule('../repositories/usersRepository.js', () => ({
  findByEmail: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
}));

const { createProfile, listProfiles, removeProfile } = await import('../services/profilesService.js');
const { getAll, removeById } = await import('../repositories/profilesRepository.js');
const profilesRepository = await import('../repositories/profilesRepository.js');
const usersRepository = await import('../repositories/usersRepository.js');

const mockUser1 = { id: 'mock1-id' };
const mockUser2 = { id: 'mock2-id' };
const admin = { id: 'admin-id' };

const profile = { name: 'test', age: '20', yearsPlayed: '3', availability: 'Weekdays' };

beforeEach(() => {
  jest.resetAllMocks();
  profilesRepository.create.mockImplementation((data) => ({ id: 'fake-id', ...data }));
});

describe('createProfile', () => {
  describe('missing fields', () => {
    test.each([
    ['name', ''],
    ['age', ''],
    ['yearsPlayed', ''],
    ['availability', ''],
  ])('createProfile rejects a missing %s field', async (field, value) => {
    const result = await createProfile({ ...profile, [field]: value }, mockUser1);
    expect(result.ok).toBe(false);
    });
  });
  describe('age values', () => {
    test.each([
      ['13', false],
      ['14', true],
      ['100', true],
      ['101', false],
    ])('createProfile checks age %s (expected: %s)', async (age, expected) => {
      const result = await createProfile({ ...profile, age }, mockUser1);
      expect(result.ok).toBe(expected);
    });
  });
  describe('yearsPlayed values', () => {
    test.each([
      ['99', '34', false],
      ['18', '20', false],
      ['17', '20', true],
      ['0', '20', true],
      ['-5', '20', false],
    ])('createProfile checks %s yearsPlayed at age %s (expected: %s)', async (yearsPlayed, age, expected) => {
      const result = await createProfile({ ...profile, yearsPlayed, age }, mockUser1);
      expect(result.ok).toBe(expected);
    });
  });
  describe('USTA rating values', () => {
    test.each([
      ['-3', false],
      ['0.9', false],
      ['1.0', true],
      ['7.0', true],
      ['7.1', false],
      ['20', false],
    ])('createProfile checks rating %s (expected: %s)', async (ustaRating, expected) => {
      const result = await createProfile({ ...profile, ustaRating },  mockUser1);
      expect(result.ok).toBe(expected);
    });
  });
  describe('USTA ranking values', () => {
    test('createProfile rejects a ustaRanking value below 0', async () => {
      const result = await createProfile({ ...profile, ustaRanking: '-30' }, mockUser1);
      expect(result.ok).toBe(false);
    });
  });
  describe('contact values', () => {
    test.each([
      ['x'.repeat(100), true],
      ['x'.repeat(101), false],
      [12345, false],
    ])('createProfile checks contact value %p (expected: %s)', async (contact, expected) => {
      const result = await createProfile({ ...profile, contact }, mockUser1);
      expect(result.ok).toBe(expected);
      if(!expected && typeof contact === 'string') expect(result.error.status).toBe(400);
    });
    test('createProfile saves a trimmed contact when one is given', async () => {
      const result = await createProfile({ ...profile, contact: '  d@umass.edu ' }, mockUser1);
      expect(result.ok).toBe(true);
      expect(result.value.contact).toBe('d@umass.edu');
    });
    test('createProfile treats a blank contact as no contact', async () => {
      const result = await createProfile({ ...profile, contact: '   ' }, mockUser1);
      expect(result.ok).toBe(true);
      expect(result.value.contact).toBe(null);
    });
  });
  describe('profile creation', () => {
    test('createProfile saves a valid profile and returns it', async () => {
      const result = await createProfile({ name: 'D', age: '22', yearsPlayed: '1', availability: 'Sunday Mornings' }, mockUser1);
      expect(result.ok).toBe(true);
      expect(result.value).toEqual({ id: 'fake-id', name: 'D', ownerId: 'mock1-id', age: 22, yearsPlayed: 1, ustaRanking: null, ustaRating: null, availability: 'Sunday Mornings', contact: null });
    });
  });
});

describe('listProfiles', () => {
  test('listProfiles hides contact from visitors who are not logged in', async () => {
    getAll.mockResolvedValueOnce([{ ...profile, _id: '1', contact: 'a@umass.edu' }]);
    const result = await listProfiles({}, undefined);
    expect(result.value[0].contact).toBe(null);
  });
  test('listProfiles shows contact to logged-in users', async () => {
    getAll.mockResolvedValueOnce([{ ...profile, _id: '1', contact: 'a@umass.edu' }]);
    usersRepository.findById.mockResolvedValueOnce({ _id: 'mock2-id', role: 'member' });
    const result = await listProfiles({}, mockUser2);
    expect(result.value[0].contact).toBe('a@umass.edu');
  });
  test('listProfiles filters by availability, ignoring case', async () => {
    getAll.mockResolvedValueOnce([
      { _id: '1', name: 'A', age: 20, yearsPlayed: 2, availability: 'Weekends, Weekday Evenings' },
      { _id: '2', name: 'B', age: 21, yearsPlayed: 3, availability: 'Tuesday mornings' },
    ]);
    const result = await listProfiles({ availability: 'WEEKEND' });
    expect(result.value.map((profile) => profile.name)).toEqual(['A']);
  });
  test('listProfiles returns nothing when no availability matches', async () => {
    getAll.mockResolvedValueOnce([{ ...profile, _id: '1' }]);
    const result = await listProfiles({ availability: 'holidays' });
    expect(result.value).toEqual([]);
  });
  test('listProfiles returns profiles sorted alphabetically by name', async () => {
    getAll.mockResolvedValueOnce([
      { _id: '1', name: 'C', age: '19', yearsPlayed: '4', availability: 'Weekdays' },
      { _id: '2', name: 'B', age: '20', yearsPlayed: '5', availability: 'Weekends' },
      { _id: '3', name: 'A', age: '21', yearsPlayed: '3', availability: 'Weekday Afternoons' },
    ]);
    const result = await listProfiles();
    expect(result.value.map((profile) => profile.name)).toEqual(['A', 'B', 'C']);
  });
});

describe('removeProfile', () => {
  test('removeProfile successfully deletes a given profile', async () => {
    profilesRepository.findById.mockResolvedValueOnce({ _id: 'fake-id', ownerId: { toString: () => 'mock1-id' }});
    removeById.mockResolvedValueOnce({ _id: 'fake-id' });
    const result = await removeProfile('fake-id', mockUser1);
    expect(result.ok).toBe(true);
    expect(removeById).toHaveBeenCalledWith('fake-id');
  });
  test('removeProfile throws an error when deletion fails', async () => {
    profilesRepository.findById.mockResolvedValueOnce({ _id: 'fake-id', ownerId: { toString: () => 'mock1-id' }});

    removeById.mockRejectedValueOnce(new Error('Failed to delete from database'));
    const result = await removeProfile('fake-id', mockUser1);
    expect(result.ok).toBe(false);
    expect(result.error.status).toBe(500);
    expect(result.error.message).toBe('Failed to delete from database');
  });
  test('removeProfile successfully deletes a profile when attempted by an admin', async () => {
    profilesRepository.findById.mockResolvedValueOnce({ _id: 'a1', ownerId: { toString: () => 'mock1-id' }});
    usersRepository.findById.mockResolvedValueOnce({ _id: 'admin-id', role: 'admin' });
    removeById.mockResolvedValueOnce( { _id: 'a1' });
    const result = await removeProfile('a1', admin);
    expect(result.ok).toBe(true);
    expect(usersRepository.findById).toHaveBeenCalledWith('admin-id');
  });
  test('removeProfile successfully deletes a profile when attempted by an owner', async () => {
    profilesRepository.findById.mockResolvedValueOnce({ _id: 'b1', ownerId: { toString: () => 'mock1-id' }});
    const result = await removeProfile('b1', mockUser1);
    expect(result.ok).toBe(true);
  });
  test('removeProfile throws a 403 error when deletion is attempted by a non-owner and non-admin', async () => {
    profilesRepository.findById.mockResolvedValueOnce({ _id: 'c1', ownerId: { toString: () => 'mock1-id' }});
    usersRepository.findById.mockResolvedValueOnce({ _id: 'mock2-id', role: 'member' });

    const result = await removeProfile('c1', mockUser2);
    expect(usersRepository.findById).toHaveBeenCalledWith('mock2-id');
    expect(result.ok).toBe(false);
    expect(result.error.status).toBe(403);
  });
});
