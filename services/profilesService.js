import { Ok, Err } from '../result.js';
import { getAll, findById, findByOwner, create, removeById } from '../repositories/profilesRepository.js';
import * as usersRepository from '../repositories/usersRepository.js';

const MIN_AGE = 14;
const MAX_AGE = 100;
const MIN_START_AGE = 3;
const MAX_CONTACT_LENGTH = 100;

const validateProfile = ({ name, age, yearsPlayed, ustaRating, ustaRanking, availability, contact }) => {
  if (!name || !age || !yearsPlayed || !availability) {
    return Err({ status: 400, message: 'Name, age, years played, and availability are required' });
  }

  const parsedAge = parseInt(age, 10);
  if (Number.isNaN(parsedAge) || parsedAge < MIN_AGE || parsedAge > MAX_AGE) {
    return Err({ status: 400, message: `Age must be a valid number between ${MIN_AGE} and ${MAX_AGE}` });
  }

  const parsedYears = parseInt(yearsPlayed, 10);
  if (Number.isNaN(parsedYears) || parsedYears < 0) {
    return Err({ status: 400, message: 'Years played must be a valid number (0+)' });
  }
  if (parsedYears > parsedAge - MIN_START_AGE) {
    return Err({ status: 400, message: `Years played is too high for an age of ${parsedAge} (players can't have started before age ${MIN_START_AGE})` });
  }

  let parsedRating = null;
  if (ustaRating) {
    parsedRating = parseFloat(ustaRating);
    if (Number.isNaN(parsedRating) || parsedRating < 1.0 || parsedRating > 7.0) {
      return Err({ status: 400, message: 'USTA rating must be between 1.0 and 7.0' });
    }
  }

  let parsedRanking = null;
  if (ustaRanking) {
    parsedRanking = parseInt(ustaRanking, 10);
    if (Number.isNaN(parsedRanking) || parsedRanking < 1) {
      return Err({ status: 400, message: 'USTA ranking must be a positive number if provided' });
    }
  }

  let parsedContact = null;
  if (contact !== undefined && contact !== null) {
    if (typeof contact !== 'string') {
      return Err({ status: 400, message: 'Contact must be text' });
    }
    parsedContact = contact.trim() || null;
    if (parsedContact && parsedContact.length > MAX_CONTACT_LENGTH) {
      return Err({ status: 400, message: `Contact must be ${MAX_CONTACT_LENGTH} characters or fewer` });
    }
  }

  return Ok({
    name: name.trim(),
    age: parsedAge,
    yearsPlayed: parsedYears,
    ustaRating: parsedRating,
    ustaRanking: parsedRanking,
    availability: availability.trim(),
    contact: parsedContact
  });
};

const isOwnerOrAdmin = async (profile, actor) => {
  if(!actor?.id) return false;

  const isOwner = profile.ownerId?.toString() === actor.id.toString();
  if(isOwner) return true;

  const account = await usersRepository.findById(actor.id);
  if(!account) return false;

  return account.role === 'admin';
};

const isAdmin = async (actor) => {
  if (!actor) return false;
  if (actor.role) return actor.role === 'admin';
  return (await usersRepository.findById(actor.id))?.role === 'admin';
};

const canChange = (profile, actor, admin) => Boolean(actor) && (admin || profile.ownerId?.toString() === actor.id);

export const createProfile = async (data, actor) => {
  const result = validateProfile(data);
  if (!result.ok) return result;

  const existing = await findByOwner(actor.id);
  if (existing) {
    return Err({ status: 409, message: 'You already have a profile, delete it first if you want to make a new one' });
  }

  const newProfile = await create({ ...result.value, ownerId: actor.id });
  return Ok(newProfile);
};

export const listProfiles = async (filters = {}, actor = undefined) => {
  const admin = await isAdmin(actor);
  let profiles = await getAll();

  if (filters.name) {
    const searchString = filters.name.toLowerCase();
    profiles = profiles.filter(p => p.name.toLowerCase().includes(searchString));
  }

  if (filters.availability) {
    const searchString = filters.availability.toLowerCase();
    profiles = profiles.filter(p => p.availability.toLowerCase().includes(searchString));
  }

  if (filters.ustaRating) {
    const targetRating = parseFloat(filters.ustaRating);
    profiles = profiles.filter(p => p.ustaRating === targetRating);
  }

  if (filters.ustaRanking) {
    const maxRanking = parseInt(filters.ustaRanking, 10);
    profiles = profiles.filter(p => p.ustaRanking > 0 && p.ustaRanking <= maxRanking);
  }

  profiles.sort((a, b) => a.name.localeCompare(b.name));
  return Ok(profiles.map((profile) => ({
    ...profile,
    id: profile._id.toString(),
    contact: actor ? profile.contact ?? null : null,
    canChange: canChange(profile, actor, admin),
  })));
};

export const removeProfile = async (id, actor) => {
  try {
    const existing = await findById(id);
    if(!existing) return Err({ status: 404, message: 'Profile not found' });
    if(!(await isOwnerOrAdmin(existing, actor))) return Err({ status: 403, message: 'You do not have permission to delete this profile' });
    await removeById(id);
    return Ok({ success: true });
  } catch(error) {
    return Err({ status: 500, message: 'Failed to delete from database' });
  }
};