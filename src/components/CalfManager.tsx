import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { format, parseISO, differenceInDays, startOfToday, addDays, subDays } from 'date-fns';
import {
  Heart,
  Plus,
  Trash2,
  Edit2,
  Search,
  Calendar,
  Baby,
  Milk,
  AlertCircle,
  Sparkles,
  ChevronRight,
  Info,
  Filter,
  RefreshCw,
  X,
  ShieldCheck,
  CalendarDays,
  Award,
  BellRing,
  CalendarClock,
  Users,
} from 'lucide-react';
import {
  CalfRecord,
  CalfRecordInput,
  CalfStage,
  CalfGender,
  CalfFeedType,
  CalfHealthStatus,
  DewormingEntry,
  CowBreedingRecord,
  CowBreedingInput,
  CowBreedingStatus,
  CowHealthRecord,
  CowHealthRecordInput,
  CowHealthRecordType,
  CowOffspringSummary,
  CowBreedingAttempt,
  CowBreedingAttemptInput,
  CowBreedingAttemptResult,
} from '../types/dairy';
import {
  fetchCalves,
  saveCalf,
  deleteCalf,
  fetchBreedingRecords,
  saveBreedingRecord,
  fetchBreedingAttempts,
  saveBreedingAttempt,
  deleteBreedingAttempt,
  fetchCowHealthRecords,
  saveCowHealthRecord,
  deleteCowHealthRecord,
  fetchHerdCows,
  addHerdCow,
} from '../lib/supabase';
import {
  CALF_STAGES,
  CALF_FEED_TYPES,
  CALF_BREEDS,
  CALF_HEALTH_STATUSES,
  BREEDING_STATUS_META,
  calculateCalfAge,
  analyzeReproductionCycle,
  getCalfFeedingGuide,
} from '../lib/calfData';
import { COW_GROUPS, CowGroup } from '../lib/cowGroupData';

type ActiveTab = 'calves' | 'mothers' | 'breeding' | 'health' | 'feeding';

const ordinalLabel = (n: number): string => {
  const suffixes = ['th', 'st', 'nd', 'rd'];
  const remainder = n % 100;
  return `${n}${suffixes[(remainder - 20) % 10] || suffixes[remainder] || suffixes[0]}`;
};

// All dates in this section are shown as dd/MMM/yyyy (e.g. 24/Oct/2026).
const DATE_DISPLAY_FORMAT = 'dd/MMM/yyyy';
const HEALTH_RECORD_TYPE_LABELS: Record<CowHealthRecordType, string> = {
  illness: 'Illness',
  vaccination: 'Vaccination',
  treatment: 'Treatment / Medicine',
  checkup: 'Health checkup',
  other: 'Other',
};

const ATTEMPT_RESULT_META: Record<CowBreedingAttemptResult, { label: string; className: string }> = {
  pending: { label: 'Awaiting result', className: 'bg-purple-50 text-purple-700 border-purple-200' },
  pregnant: { label: 'Pregnant', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  not_pregnant: { label: 'Not pregnant', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  repeat_heat: { label: 'Repeat heat', className: 'bg-orange-50 text-orange-700 border-orange-200' },
};

const formatDisplayDate = (date?: string | null): string => {
  if (!date) return '—';
  try {
    return format(parseISO(date), DATE_DISPLAY_FORMAT);
  } catch {
    return date;
  }
};

// Shows how many days after birth this deworming was done.
const dewormingAgeLabel = (date: string, dob?: string): string => {
  if (!dob) return '';
  try {
    const days = differenceInDays(parseISO(date), parseISO(dob));
    if (days <= 0) return '';
    return `${days} days after birth`;
  } catch {
    return '';
  }
};

// Old Cow Sheet demo profiles used IDs such as "sheet-G1" for the same G1 cow.
const normalizeCowId = (cowId: string): string => {
  const normalized = cowId.trim().toUpperCase();
  const matchingGroup = COW_GROUPS.find(group => normalized === `SHEET-${group}`);
  return matchingGroup || normalized;
};

// Orders cows by their group sequence (G1, G2, G3, G4, G6, G7, G8, then others).
const groupSortIndex = (cowId: string): number => {
  const normalizedId = normalizeCowId(cowId);
  const known = COW_GROUPS.indexOf(normalizedId as CowGroup);
  if (known !== -1) return known;
  const numeric = parseInt(normalizedId.replace(/\D/g, ''), 10);
  return Number.isNaN(numeric) ? Number.MAX_SAFE_INTEGER : COW_GROUPS.length + numeric;
};

// Human-friendly text for how far away a due date is.
const dueDateText = (daysUntil: number): string => {
  if (daysUntil < 0) return `overdue by ${Math.abs(daysUntil)} day${Math.abs(daysUntil) === 1 ? '' : 's'}`;
  if (daysUntil === 0) return 'due today';
  return `in ${daysUntil} day${daysUntil === 1 ? '' : 's'}`;
};

type CalfManagerView = 'all' | 'calves' | 'cows';

const CALF_VIEW_TABS: ActiveTab[] = ['calves', 'feeding'];
const COW_VIEW_TABS: ActiveTab[] = ['mothers', 'breeding', 'health'];

export const CalfManager: React.FC<{ view?: CalfManagerView }> = ({ view = 'all' }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>(view === 'cows' ? 'mothers' : 'calves');
  const [calves, setCalves] = useState<CalfRecord[]>([]);
  const [breedingRecords, setBreedingRecords] = useState<CowBreedingRecord[]>([]);
  const [breedingAttempts, setBreedingAttempts] = useState<CowBreedingAttempt[]>([]);
  const [healthRecords, setHealthRecords] = useState<CowHealthRecord[]>([]);
  const [herdCows, setHerdCows] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [calvesError, setCalvesError] = useState<string | null>(null);
  // Canonical herd groups plus any extra cows found in the records, ordered G1→G8.
  const cowList = useMemo(() => {
    const ids = new Set<string>([
      ...COW_GROUPS,
      ...herdCows.map(normalizeCowId),
      ...calves.map(calf => normalizeCowId(calf.mother_id)),
      ...breedingRecords.map(record => normalizeCowId(record.cow_id)),
      ...healthRecords.map(record => normalizeCowId(record.cow_id)),
    ].filter(Boolean));
    return Array.from(ids).sort((a, b) => groupSortIndex(a) - groupSortIndex(b) || a.localeCompare(b));
  }, [calves, breedingRecords, healthRecords, herdCows]);

  // Which tabs this instance shows: calf-only view, cow-only view, or everything.
  const visibleTabs: ActiveTab[] = view === 'calves' ? CALF_VIEW_TABS : view === 'cows' ? COW_VIEW_TABS : [...CALF_VIEW_TABS, ...COW_VIEW_TABS];
  const effectiveTab: ActiveTab = visibleTabs.includes(activeTab) ? activeTab : visibleTabs[0];
  const isCalfView = effectiveTab === 'calves' || effectiveTab === 'feeding';

  // Filters for Calves Directory
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMother, setFilterMother] = useState('all');
  const [filterStage, setFilterStage] = useState('all');
  const [filterGender, setFilterGender] = useState('all');

  // Modals
  const [isCalfModalOpen, setIsCalfModalOpen] = useState(false);
  const [editingCalf, setEditingCalf] = useState<CalfRecord | null>(null);
  const [isBreedingModalOpen, setIsBreedingModalOpen] = useState(false);
  const [editingBreeding, setEditingBreeding] = useState<CowBreedingRecord | null>(null);
  const [isHealthModalOpen, setIsHealthModalOpen] = useState(false);
  const [editingHealthRecord, setEditingHealthRecord] = useState<CowHealthRecord | null>(null);
  const [healthCowId, setHealthCowId] = useState('');
  const [healthEventDate, setHealthEventDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [healthRecordType, setHealthRecordType] = useState<CowHealthRecordType>('illness');
  const [healthCondition, setHealthCondition] = useState('');
  const [healthVaccine, setHealthVaccine] = useState('');
  const [healthMedicine, setHealthMedicine] = useState('');
  const [healthDosage, setHealthDosage] = useState('');
  const [healthProvider, setHealthProvider] = useState('');
  const [healthNotes, setHealthNotes] = useState('');
  const [healthFormError, setHealthFormError] = useState<string | null>(null);
  const [isAddCowModalOpen, setIsAddCowModalOpen] = useState(false);
  const [newCowId, setNewCowId] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Form State - Calf
  const [formTag, setFormTag] = useState('');
  const [formName, setFormName] = useState('');
  const [formMotherId, setFormMotherId] = useState('');
  const [isNewMother, setIsNewMother] = useState(false);
  const [formGender, setFormGender] = useState<CalfGender>('female');
  const [formBreed, setFormBreed] = useState(CALF_BREEDS[0]);
  const [formDob, setFormDob] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [formBirthWeight, setFormBirthWeight] = useState('');
  const [formCurrentWeight, setFormCurrentWeight] = useState('');
  const [formSire, setFormSire] = useState('');
  const [formStage, setFormStage] = useState<CalfStage>('milk_fed');
  const [formHealth, setFormHealth] = useState<CalfHealthStatus>('healthy');
  const [formMilkIntake, setFormMilkIntake] = useState('4.0');
  const [formFeedType, setFormFeedType] = useState<CalfFeedType>('milk_and_starter');
  const [formColostrumFed, setFormColostrumFed] = useState(true);
  const [formDewormingDate, setFormDewormingDate] = useState('');
  const [formDewormingMedicine, setFormDewormingMedicine] = useState('');
  const [formDewormings, setFormDewormings] = useState<DewormingEntry[]>([]);
  const [formNextDewormingDate, setFormNextDewormingDate] = useState('');
  const [formVaccines, setFormVaccines] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form State - Breeding
  const [bFormCowId, setBFormCowId] = useState('');
  const [bFormLastCalvingDate, setBFormLastCalvingDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [bFormStatus, setBFormStatus] = useState<CowBreedingStatus>('resting');
  const [bFormLastHeatDate, setBFormLastHeatDate] = useState('');
  const [bFormAiDate, setBFormAiDate] = useState('');
  const [bFormAiSireCode, setBFormAiSireCode] = useState('');
  const [bFormAiTechnician, setBFormAiTechnician] = useState('');
  const [bFormPdDate, setBFormPdDate] = useState('');
  const [bFormIsPregnant, setBFormIsPregnant] = useState(false);
  const [bFormNotes, setBFormNotes] = useState('');
  const [breedingFormError, setBreedingFormError] = useState<string | null>(null);

  // Form State - Breeding Attempt (repeat AI / heat history)
  const [isAttemptModalOpen, setIsAttemptModalOpen] = useState(false);
  const [attemptCowId, setAttemptCowId] = useState('');
  const [aFormHeatDate, setAFormHeatDate] = useState('');
  const [aFormAiDate, setAFormAiDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [aFormSire, setAFormSire] = useState('');
  const [aFormTechnician, setAFormTechnician] = useState('');
  const [aFormResult, setAFormResult] = useState<CowBreedingAttemptResult>('pending');
  const [aFormNotes, setAFormNotes] = useState('');
  const [attemptFormError, setAttemptFormError] = useState<string | null>(null);
  const [deleteAttemptId, setDeleteAttemptId] = useState<string | null>(null);

  // Selected feeding guide age for interactive simulator
  const [guideAgeDays, setGuideAgeDays] = useState<number>(20);

  // Load data
  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [calvesRes, breedRes, healthRes, cowsRes, attemptsRes] = await Promise.all([
        fetchCalves(),
        fetchBreedingRecords(),
        fetchCowHealthRecords(),
        fetchHerdCows(),
        fetchBreedingAttempts(),
      ]);

      setCalves(calvesRes.data);
      setCalvesError([calvesRes.error, breedRes.error, healthRes.error, cowsRes.error, attemptsRes.error].filter(Boolean).join(' ') || null);
      setBreedingRecords(breedRes.data);
      setHealthRecords(healthRes.data);
      setHerdCows(cowsRes.data);
      setBreedingAttempts(attemptsRes.data);

    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Derived Statistics - calves side
  const calfStats = useMemo(() => {
    const total = calves.length;
    const femaleHeifers = calves.filter(c => c.gender === 'female' && c.stage !== 'sold' && c.stage !== 'deceased').length;
    const maleCalves = calves.filter(c => c.gender === 'male' && c.stage !== 'sold' && c.stage !== 'deceased').length;
    const milkFed = calves.filter(c => c.stage === 'milk_fed').length;
    const totalDailyMilkFed = calves
      .filter(c => c.stage === 'milk_fed')
      .reduce((sum, c) => sum + (c.milk_intake_liters || 0), 0);

    return { total, femaleHeifers, maleCalves, milkFed, totalDailyMilkFed };
  }, [calves]);

  // Derived Statistics - cow side (breeding, pregnancy, health)
  const cowStats = useMemo(() => {
    const totalCows = cowList.length;
    const readyForAI = breedingRecords.filter(b => b.status === 'heat_ready').length;
    const pregnantCount = breedingRecords.filter(b => b.status === 'confirmed_pregnant' || b.is_pregnant).length;
    const healthEvents = healthRecords.length;

    return { totalCows, readyForAI, pregnantCount, healthEvents };
  }, [cowList, breedingRecords, healthRecords]);

  // Mother Cows & Offspring Summaries
  const motherSummaries: CowOffspringSummary[] = useMemo(() => {
    return cowList.map(cowId => {
      const motherCalves = calves.filter(c => normalizeCowId(c.mother_id) === cowId);
      const femaleCount = motherCalves.filter(c => c.gender === 'female').length;
      const maleCount = motherCalves.filter(c => c.gender === 'male').length;
      const activeCount = motherCalves.filter(c => c.stage !== 'sold' && c.stage !== 'deceased').length;
      const breedRecord = breedingRecords.find(b => normalizeCowId(b.cow_id) === cowId);

      // Latest calf DOB
      const sorted = [...motherCalves].sort((a, b) => b.dob.localeCompare(a.dob));
      const lastCalving = sorted[0]?.dob || breedRecord?.last_calving_date;

      return {
        cow_id: cowId,
        cow_name: `Cow ${cowId}`,
        total_calves: motherCalves.length,
        female_calves: femaleCount,
        male_calves: maleCount,
        active_calves: activeCount,
        calves: sorted,
        last_calving_date: lastCalving,
        breeding_record: breedRecord,
      };
    });
  }, [cowList, calves, breedingRecords]);

  // Filtered calves list
  const filteredCalves = useMemo(() => {
    const list = calves.filter(calf => {
      if (filterMother !== 'all' && normalizeCowId(calf.mother_id) !== filterMother) return false;
      if (filterStage !== 'all' && calf.stage !== filterStage) return false;
      if (filterGender !== 'all' && calf.gender !== filterGender) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTag = calf.tag_number.toLowerCase().includes(query);
        const matchesName = calf.name.toLowerCase().includes(query);
        const matchesMother = calf.mother_id.toLowerCase().includes(query);
        const matchesBreed = calf.breed.toLowerCase().includes(query);
        if (!matchesTag && !matchesName && !matchesMother && !matchesBreed) return false;
      }
      return true;
    });

    // Order by cow group (G1, G2, G3, G4, G6, G7, G8…) then by tag number.
    return list.sort((a, b) => {
      const groupDiff = groupSortIndex(a.mother_id) - groupSortIndex(b.mother_id);
      if (groupDiff !== 0) return groupDiff;
      return a.tag_number.localeCompare(b.tag_number);
    });
  }, [calves, filterMother, filterStage, filterGender, searchQuery]);

  // Calves whose next deworming is due within 4 days (or already overdue).
  const dewormingAlerts = useMemo(() => {
    const today = startOfToday();
    return calves
      .map(calf => {
        const next = calf.next_deworming_date;
        if (!next) return null;
        const daysUntil = differenceInDays(parseISO(next), today);
        if (daysUntil > 4) return null;
        return { calf, next, daysUntil };
      })
      .filter((item): item is { calf: CalfRecord; next: string; daysUntil: number } => item !== null)
      .sort((a, b) => a.daysUntil - b.daysUntil);
  }, [calves]);

  // Every cow in the herd paired with its breeding record (if one exists),
  // so the tracker always lists all cows, not only those with saved records.
  const breedingRows = useMemo(
    () => cowList.map(cowId => ({
      cowId,
      record: breedingRecords.find(b => normalizeCowId(b.cow_id) === cowId),
    })),
    [cowList, breedingRecords]
  );

  // Breeding attempts grouped by cow, newest first — old dates stay in history.
  const attemptsByCow = useMemo(() => {
    const map = new Map<string, CowBreedingAttempt[]>();
    for (const attempt of breedingAttempts) {
      const key = normalizeCowId(attempt.cow_id);
      const list = map.get(key) ?? [];
      list.push(attempt);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) =>
        (b.ai_date || b.heat_date || b.created_at || '').localeCompare(a.ai_date || a.heat_date || a.created_at || '')
      );
    }
    return map;
  }, [breedingAttempts]);

  const handleAddCow = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = newCowId.trim();
    if (!id) return;
    const result = await addHerdCow(id);
    if (!result.success || !result.id) {
      setCalvesError(result.error || 'Could not save the mother cow.');
      return;
    }
    setHerdCows(previous => previous.includes(result.id!) ? previous : [...previous, result.id!]);
    setCalvesError(null);
    setNewCowId('');
    setIsAddCowModalOpen(false);
  };

  // Handle open calf modal
  const handleOpenAddCalf = (defaultMother?: string) => {
    setEditingCalf(null);
    setFormTag(`CLF-${(defaultMother || 'NEW')}-${String(calves.length + 1).padStart(2, '0')}`);
    setFormName('');
    setFormMotherId(defaultMother || '');
    setIsNewMother(false);
    setFormGender('female');
    setFormBreed(CALF_BREEDS[0]);
    setFormDob(format(new Date(), 'yyyy-MM-dd'));
    setFormBirthWeight('32');
    setFormCurrentWeight('36');
    setFormSire('');
    setFormStage('milk_fed');
    setFormHealth('healthy');
    setFormMilkIntake('4.0');
    setFormFeedType('milk_and_starter');
    setFormColostrumFed(true);
    setFormDewormingDate('');
    setFormDewormingMedicine('');
    setFormDewormings([]);
    setFormNextDewormingDate('');
    setFormVaccines('Colostrum Day 1');
    setFormNotes('');
    setFormError(null);
    setIsCalfModalOpen(true);
  };

  const handleOpenEditCalf = (calf: CalfRecord) => {
    setEditingCalf(calf);
    setFormTag(calf.tag_number);
    setFormName(calf.name);
    setFormMotherId(normalizeCowId(calf.mother_id));
    setIsNewMother(false);
    setFormGender(calf.gender);
    setFormBreed(calf.breed);
    setFormDob(calf.dob);
    setFormBirthWeight(calf.birth_weight ? String(calf.birth_weight) : '');
    setFormCurrentWeight(calf.current_weight ? String(calf.current_weight) : '');
    setFormSire(calf.sire_details || '');
    setFormStage(calf.stage);
    setFormHealth(calf.health_status);
    setFormMilkIntake(calf.milk_intake_liters != null ? String(calf.milk_intake_liters) : '0');
    setFormFeedType(calf.feed_type || 'milk_and_starter');
    setFormColostrumFed(calf.colostrum_fed !== false);
    setFormDewormings(calf.dewormings || []);
    setFormNextDewormingDate(calf.next_deworming_date || '');
    setFormDewormingDate('');
    setFormDewormingMedicine('');
    setFormVaccines(calf.vaccines_given || '');
    setFormNotes(calf.notes || '');
    setFormError(null);
    setIsCalfModalOpen(true);
  };

  const handleAddDeworming = () => {
    if (!formDewormingDate) return;
    const entry: DewormingEntry = {
      date: formDewormingDate,
      medicine: formDewormingMedicine.trim() || undefined,
    };
    setFormDewormings(prev =>
      [...prev.filter(item => item.date !== entry.date), entry].sort((a, b) => a.date.localeCompare(b.date))
    );
    setFormDewormingDate('');
    setFormDewormingMedicine('');
  };

  const handleRemoveDeworming = (date: string) => {
    setFormDewormings(prev => prev.filter(item => item.date !== date));
  };

  // Handle save calf
  const handleSaveCalf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTag.trim()) {
      setFormError('Please enter the calf tag number.');
      return;
    }
    if (!formMotherId) {
      setFormError('Please select the mother cow.');
      return;
    }

    let motherId = formMotherId;
    if (isNewMother) {
      const motherResult = await addHerdCow(formMotherId);
      if (!motherResult.success || !motherResult.id) {
        setFormError(motherResult.error || 'Could not save the mother cow.');
        return;
      }
      motherId = motherResult.id;
      setHerdCows(previous => previous.includes(motherResult.id!) ? previous : [...previous, motherResult.id!]);
    }

    setIsSaving(true);
    setFormError(null);

    // Include a date typed into the deworming inputs but not yet added via the button.
    const pendingDeworming: DewormingEntry | null = formDewormingDate
      ? { date: formDewormingDate, medicine: formDewormingMedicine.trim() || undefined }
      : null;
    const dewormings = pendingDeworming
      ? [...formDewormings.filter(item => item.date !== pendingDeworming.date), pendingDeworming]
      : [...formDewormings];
    dewormings.sort((a, b) => a.date.localeCompare(b.date));

    const input: CalfRecordInput = {
      id: editingCalf?.id,
      tag_number: formTag.trim(),
      name: formName.trim() || formTag.trim(),
      mother_id: motherId,
      gender: formGender,
      breed: formBreed,
      dob: formDob,
      birth_weight: formBirthWeight ? parseFloat(formBirthWeight) : undefined,
      current_weight: formCurrentWeight ? parseFloat(formCurrentWeight) : undefined,
      sire_details: formSire.trim() || undefined,
      stage: formStage,
      health_status: formHealth,
      milk_intake_liters: formMilkIntake ? parseFloat(formMilkIntake) : 0,
      feed_type: formFeedType,
      colostrum_fed: formColostrumFed,
      dewormings,
      next_deworming_date: formNextDewormingDate || undefined,
      vaccines_given: formVaccines.trim() || undefined,
      notes: formNotes.trim() || undefined,
    };

    const res = await saveCalf(input);
    setIsSaving(false);

    if (res.success) {
      setIsCalfModalOpen(false);
      loadAllData();
    } else {
      setFormError(res.error || 'Could not save the record. Please try again.');
    }
  };

  // Handle delete calf
  const handleDeleteCalf = async (id: string) => {
    const result = await deleteCalf(id);
    if (!result.success) {
      setCalvesError(result.error || 'Could not delete the calf record.');
      setDeleteConfirmId(null);
      return;
    }
    setDeleteConfirmId(null);
    loadAllData();
  };

  // Handle open breeding modal
  const handleOpenBreedingModal = (cowId?: string) => {
    const targetCow = cowId || '';
    const existing = breedingRecords.find(b => normalizeCowId(b.cow_id) === normalizeCowId(targetCow));

    setEditingBreeding(existing || null);
    setBFormCowId(targetCow);
    setBFormLastCalvingDate(existing?.last_calving_date || format(new Date(), 'yyyy-MM-dd'));
    setBFormStatus(existing?.status || 'resting');
    setBFormLastHeatDate(existing?.last_heat_date || '');
    setBFormAiDate(existing?.ai_date || '');
    setBFormAiSireCode(existing?.ai_sire_code || '');
    setBFormAiTechnician(existing?.ai_technician || '');
    setBFormPdDate(existing?.pd_date || '');
    setBFormIsPregnant(existing?.is_pregnant ?? (existing?.status === 'confirmed_pregnant'));
    setBFormNotes(existing?.notes || '');
    setBreedingFormError(null);
    setIsBreedingModalOpen(true);
  };

  // Handle save breeding record
  const handleSaveBreeding = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setBreedingFormError(null);

    const isPregnant = bFormIsPregnant || bFormStatus === 'confirmed_pregnant';
    // Auto-compute expected dates so the tracker reflects the new status immediately.
    const expectedCalvingDate = isPregnant && bFormAiDate
      ? format(addDays(parseISO(bFormAiDate), 280), 'yyyy-MM-dd')
      : undefined;
    const expectedDryDate = expectedCalvingDate
      ? format(subDays(parseISO(expectedCalvingDate), 60), 'yyyy-MM-dd')
      : undefined;
    const nextHeatDate = !isPregnant && bFormAiDate
      ? format(addDays(parseISO(bFormAiDate), 21), 'yyyy-MM-dd')
      : undefined;

    const input: CowBreedingInput = {
      // Reuse the record id only when the same cow is still selected.
      id: editingBreeding && normalizeCowId(editingBreeding.cow_id) === normalizeCowId(bFormCowId)
        ? editingBreeding.id
        : undefined,
      cow_id: bFormCowId,
      last_calving_date: bFormLastCalvingDate,
      status: bFormStatus,
      last_heat_date: bFormLastHeatDate || undefined,
      ai_date: bFormAiDate || undefined,
      ai_sire_code: bFormAiSireCode.trim() || undefined,
      ai_technician: bFormAiTechnician.trim() || undefined,
      pd_date: bFormPdDate || undefined,
      is_pregnant: isPregnant,
      expected_calving_date: expectedCalvingDate,
      expected_dry_date: expectedDryDate,
      next_heat_expected_date: nextHeatDate,
      notes: bFormNotes.trim() || undefined,
    };

    const res = await saveBreedingRecord(input);
    setIsSaving(false);

    if (res.success) {
      setIsBreedingModalOpen(false);
      loadAllData();
    } else {
      setBreedingFormError(res.error || 'Could not save mother/breeding data.');
    }
  };

  // Handle breeding attempt (repeat AI / heat) modal
  const handleOpenAttemptModal = (cowId: string) => {
    setAttemptCowId(cowId);
    setAFormHeatDate('');
    setAFormAiDate(format(new Date(), 'yyyy-MM-dd'));
    setAFormSire('');
    setAFormTechnician('');
    setAFormResult('pending');
    setAFormNotes('');
    setAttemptFormError(null);
    setIsAttemptModalOpen(true);
  };

  const handleSaveAttempt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attemptCowId) {
      setAttemptFormError('Please select a cow.');
      return;
    }
    setIsSaving(true);
    setAttemptFormError(null);

    const input: CowBreedingAttemptInput = {
      cow_id: attemptCowId,
      heat_date: aFormHeatDate || undefined,
      ai_date: aFormAiDate || undefined,
      sire_code: aFormSire.trim() || undefined,
      technician: aFormTechnician.trim() || undefined,
      result: aFormResult,
      notes: aFormNotes.trim() || undefined,
    };

    const res = await saveBreedingAttempt(input);
    if (!res.success) {
      setIsSaving(false);
      setAttemptFormError(res.error || 'Could not save the breeding attempt.');
      return;
    }

    // Keep the main breeding record in sync with the latest attempt so the
    // tracker shows the newest AI/heat dates while history stays preserved.
    const mainRecord = breedingRecords.find(b => normalizeCowId(b.cow_id) === normalizeCowId(attemptCowId));
    if (mainRecord && (aFormAiDate || aFormHeatDate)) {
      const pregnant = aFormResult === 'pregnant';
      const backToHeat = aFormResult === 'not_pregnant' || aFormResult === 'repeat_heat';
      await saveBreedingRecord({
        id: mainRecord.id,
        cow_id: mainRecord.cow_id,
        last_calving_date: mainRecord.last_calving_date,
        status: pregnant ? 'confirmed_pregnant' : backToHeat ? 'heat_ready' : 'inseminated',
        last_heat_date: aFormHeatDate || mainRecord.last_heat_date,
        ai_date: aFormAiDate || mainRecord.ai_date,
        ai_sire_code: aFormSire.trim() || mainRecord.ai_sire_code,
        ai_technician: aFormTechnician.trim() || mainRecord.ai_technician,
        pd_date: mainRecord.pd_date,
        is_pregnant: pregnant ? true : backToHeat ? false : mainRecord.is_pregnant,
        notes: mainRecord.notes,
      });
    }

    setIsSaving(false);
    setIsAttemptModalOpen(false);
    loadAllData();
  };

  const handleDeleteAttempt = async (id: string) => {
    const result = await deleteBreedingAttempt(id);
    if (!result.success) {
      setCalvesError(result.error || 'Could not delete the breeding attempt.');
      return;
    }
    setDeleteAttemptId(null);
    loadAllData();
  };

  const handleOpenHealthModal = (record?: CowHealthRecord, cowId?: string) => {
    setEditingHealthRecord(record || null);
    setHealthCowId(record?.cow_id || cowId || cowList[0] || '');
    setHealthEventDate(record?.event_date || format(new Date(), 'yyyy-MM-dd'));
    setHealthRecordType(record?.record_type || 'illness');
    setHealthCondition(record?.condition || '');
    setHealthVaccine(record?.vaccine_name || '');
    setHealthMedicine(record?.medicine || '');
    setHealthDosage(record?.dosage || '');
    setHealthProvider(record?.provider || '');
    setHealthNotes(record?.notes || '');
    setHealthFormError(null);
    setIsHealthModalOpen(true);
  };

  const handleSaveHealthRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!healthCowId) {
      setHealthFormError('Please select a cow.');
      return;
    }

    setIsSaving(true);
    setHealthFormError(null);
    const input: CowHealthRecordInput = {
      id: editingHealthRecord?.id,
      cow_id: healthCowId,
      event_date: healthEventDate,
      record_type: healthRecordType,
      condition: healthCondition.trim() || undefined,
      vaccine_name: healthVaccine.trim() || undefined,
      medicine: healthMedicine.trim() || undefined,
      dosage: healthDosage.trim() || undefined,
      provider: healthProvider.trim() || undefined,
      notes: healthNotes.trim() || undefined,
    };
    const result = await saveCowHealthRecord(input);
    setIsSaving(false);

    if (!result.success) {
      setHealthFormError(result.error || 'Could not save the health record.');
      return;
    }
    setIsHealthModalOpen(false);
    loadAllData();
  };

  const handleDeleteHealthRecord = async (record: CowHealthRecord) => {
    if (!window.confirm(`Delete this health record for Cow ${record.cow_id}?`)) return;
    const result = await deleteCowHealthRecord(record.id);
    if (!result.success) {
      setCalvesError(result.error || 'Could not delete health record.');
      return;
    }
    loadAllData();
  };

  // Shared "AI / Heat History" block shown inside each cow's breeding card.
  const renderAttemptHistory = (cowId: string) => {
    const attempts = attemptsByCow.get(normalizeCowId(cowId)) ?? [];
    return (
      <div className="mt-4 rounded-lg border border-ink-100 bg-ink-50/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-ink-700">
            AI / Heat History{attempts.length > 0 && <span className="text-ink-400"> ({attempts.length})</span>}
          </p>
          <button
            type="button"
            onClick={() => handleOpenAttemptModal(cowId)}
            className="inline-flex items-center gap-1 rounded-md border border-purple-200 bg-purple-50 px-2 py-1 text-[11px] font-semibold text-purple-700 hover:bg-purple-100"
          >
            <Plus className="h-3 w-3" /> Repeat AI
          </button>
        </div>
        {attempts.length === 0 ? (
          <p className="mt-1.5 text-[11px] text-ink-400">No breeding attempts recorded yet.</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {attempts.map(attempt => {
              const meta = ATTEMPT_RESULT_META[attempt.result] ?? ATTEMPT_RESULT_META.pending;
              const attemptDate = attempt.ai_date || attempt.heat_date || attempt.created_at?.slice(0, 10);
              return (
                <li
                  key={attempt.id}
                  className="flex items-center justify-between gap-2 rounded-md border border-ink-100 bg-white px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-ink-800">{formatDisplayDate(attemptDate)}</span>
                    {attempt.sire_code && <span className="text-ink-500"> · {attempt.sire_code}</span>}
                    {attempt.technician && <span className="text-ink-400"> · {attempt.technician}</span>}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${meta.className}`}>
                      {meta.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDeleteAttemptId(attempt.id)}
                      className="text-ink-300 transition hover:text-rose-600"
                      title="Delete attempt"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Herd Overview */}
      <div>
        <h3 className="text-sm font-bold text-ink-900">{isCalfView ? 'Calf Overview' : 'Cow Overview'}</h3>
        <p className="text-xs text-ink-500">
          {isCalfView
            ? 'Calf counts, daily milk feeding, and upcoming care at a glance.'
            : 'Herd size, breeding, pregnancy, and health activity at a glance.'}
        </p>
      </div>
      {calvesError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Supabase herd data: {calvesError}
        </div>
      )}
      {isCalfView ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-sky-100 bg-sky-50/70 p-3 shadow-panel">
            <div className="flex items-center gap-2 text-sky-700">
              <Baby className="h-4 w-4" />
              <span className="text-xs font-semibold">Total Calves</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-sky-950">{calfStats.total}</div>
            <p className="text-[11px] text-sky-600">All calf records</p>
          </div>

          <div className="rounded-xl border border-purple-100 bg-purple-50/70 p-3 shadow-panel">
            <div className="flex items-center gap-2 text-purple-700">
              <Award className="h-4 w-4" />
              <span className="text-xs font-semibold">Female Heifers</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-purple-950">{calfStats.femaleHeifers}</div>
            <p className="text-[11px] text-purple-600">Active female calves</p>
          </div>

          <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3 shadow-panel">
            <div className="flex items-center gap-2 text-amber-700">
              <Sparkles className="h-4 w-4" />
              <span className="text-xs font-semibold">Bull Calves</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-amber-950">{calfStats.maleCalves}</div>
            <p className="text-[11px] text-amber-600">Active male calves</p>
          </div>

          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 shadow-panel">
            <div className="flex items-center gap-2 text-blue-700">
              <Milk className="h-4 w-4" />
              <span className="text-xs font-semibold">Milk Fed Daily</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-blue-950">{calfStats.totalDailyMilkFed.toFixed(1)} L</div>
            <p className="text-[11px] text-blue-600">Across {calfStats.milkFed} milk-fed calves</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-pooja-100 bg-pooja-50/70 p-3 shadow-panel">
            <div className="flex items-center gap-2 text-pooja-700">
              <Users className="h-4 w-4" />
              <span className="text-xs font-semibold">Herd Cows</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-pooja-950">{cowStats.totalCows}</div>
            <p className="text-[11px] text-pooja-600">Mother cows tracked</p>
          </div>

          <div className="rounded-xl border border-pooja-100 bg-pooja-50/70 p-3 shadow-panel">
            <div className="flex items-center gap-2 text-pooja-700">
              <Heart className="h-4 w-4" />
              <span className="text-xs font-semibold">Ready for AI</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-pooja-800">{cowStats.readyForAI}</div>
            <p className="text-[11px] text-pooja-600">Cows ready for insemination</p>
          </div>

          <div className="rounded-xl border border-amber-100 bg-amber-50/70 p-3 shadow-panel">
            <div className="flex items-center gap-2 text-amber-700">
              <ShieldCheck className="h-4 w-4" />
              <span className="text-xs font-semibold">Pregnant</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-amber-950">{cowStats.pregnantCount}</div>
            <p className="text-[11px] text-amber-600">Confirmed pregnancies</p>
          </div>

          <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-3 shadow-panel">
            <div className="flex items-center gap-2 text-rose-700">
              <CalendarClock className="h-4 w-4" />
              <span className="text-xs font-semibold">Health Events</span>
            </div>
            <div className="mt-2 text-2xl font-bold text-rose-950">{cowStats.healthEvents}</div>
            <p className="text-[11px] text-rose-600">Treatment & vaccine records</p>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 pb-3">
        <div className="flex flex-wrap gap-1 rounded-lg bg-ink-100 p-1">
          {([
            { id: 'calves' as ActiveTab, label: 'Calves Directory', icon: Baby, iconClass: 'text-sky-600', count: calves.length as number | undefined },
            { id: 'feeding' as ActiveTab, label: 'Feeding & Health Guide', icon: Milk, iconClass: 'text-pooja-600', count: undefined as number | undefined },
            { id: 'mothers' as ActiveTab, label: 'Mothers & Offspring', icon: Heart, iconClass: 'text-pink-500', count: undefined as number | undefined },
            { id: 'breeding' as ActiveTab, label: 'Breeding & Pregnancy', icon: CalendarDays, iconClass: 'text-purple-600', count: undefined as number | undefined },
            { id: 'health' as ActiveTab, label: 'Cow Health & Treatment', icon: ShieldCheck, iconClass: 'text-rose-600', count: healthRecords.length as number | undefined },
          ])
            .filter(tab => visibleTabs.includes(tab.id))
            .map(tab => {
              const Icon = tab.icon;
              const active = effectiveTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    active ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${tab.iconClass}`} />
                  {tab.label}
                  {tab.count !== undefined && (
                    <span className="rounded-full bg-ink-200 px-1.5 py-0.5 text-[10px] text-ink-700">{tab.count}</span>
                  )}
                </button>
              );
            })}
        </div>

        <div className="flex items-center gap-2">
          {isCalfView ? (
            <button
              onClick={() => handleOpenAddCalf()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-pooja-800 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-pooja-900"
            >
              <Plus className="h-4 w-4" />
              Add Calf
            </button>
          ) : (
            <button
              onClick={() => handleOpenBreedingModal()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3.5 py-2 text-xs font-semibold text-purple-700 transition hover:bg-purple-100"
            >
              <Calendar className="h-4 w-4" />
              Update Pregnancy / AI
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: CALVES DIRECTORY */}
      {effectiveTab === 'calves' && (
        <div className="space-y-4">
          {/* Deworming due notification */}
          {dewormingAlerts.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
              <div className="flex items-center gap-2 text-amber-900">
                <BellRing className="h-5 w-5 shrink-0 text-amber-600" />
                <h3 className="text-sm font-bold">
                  Deworming Due Soon ({dewormingAlerts.length})
                </h3>
              </div>
              <ul className="mt-2 space-y-1 text-xs text-amber-800">
                {dewormingAlerts.map(({ calf, next, daysUntil }) => (
                  <li key={calf.id} className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-amber-900">{calf.name}</span>
                    <span className="text-amber-700">({calf.tag_number} · Mother {calf.mother_id})</span>
                    <span>— next deworming {formatDisplayDate(next)}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-semibold ${
                        daysUntil < 0 ? 'bg-red-100 text-red-700' : 'bg-amber-200 text-amber-900'
                      }`}
                    >
                      {dueDateText(daysUntil)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Filters Bar */}
          <div className="flex flex-col gap-3 rounded-xl border border-ink-200/80 bg-white p-3.5 shadow-panel sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-400" />
              <input
                type="text"
                placeholder="Search by calf name, tag (CLF-01), mother (G1), or breed..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-ink-200 py-1.5 pl-9 pr-3 text-sm focus:border-pooja-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 text-ink-400" />
                <span className="text-xs font-medium text-ink-500">Mother:</span>
                <select
                  value={filterMother}
                  onChange={e => setFilterMother(e.target.value)}
                  className="rounded-md border border-ink-200 bg-white px-2 py-1.5 text-xs font-medium text-ink-700"
                >
                  <option value="all">All Cows</option>
                  {cowList.map(c => (
                    <option key={c} value={c}>Cow {c}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-ink-500">Gender:</span>
                <select
                  value={filterGender}
                  onChange={e => setFilterGender(e.target.value)}
                  className="rounded-md border border-ink-200 bg-white px-2 py-1.5 text-xs font-medium text-ink-700"
                >
                  <option value="all">All</option>
                  <option value="female">♀ Female</option>
                  <option value="male">♂ Male</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-ink-500">Stage:</span>
                <select
                  value={filterStage}
                  onChange={e => setFilterStage(e.target.value)}
                  className="rounded-md border border-ink-200 bg-white px-2 py-1.5 text-xs font-medium text-ink-700"
                >
                  <option value="all">All Stages</option>
                  {Object.entries(CALF_STAGES).map(([key, meta]) => (
                    <option key={key} value={key}>{meta.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Calves Cards Grid */}
          {loading ? (
            <div className="flex items-center justify-center py-12 text-sm text-ink-400">
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Loading data...
            </div>
          ) : filteredCalves.length === 0 ? (
            <div className="rounded-xl border border-dashed border-ink-300 bg-white py-12 text-center">
              <Baby className="mx-auto h-10 w-10 text-ink-300" />
              <p className="mt-2 text-sm font-semibold text-ink-700">No calf records found</p>
              <p className="text-xs text-ink-400">Click the button above to add a calf.</p>
              <button
                onClick={() => handleOpenAddCalf()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-pooja-800 px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />  Add Calf
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredCalves.map(calf => {
                const age = calculateCalfAge(calf.dob);
                const feedMeta = calf.feed_type ? CALF_FEED_TYPES[calf.feed_type] : null;
                const dewormings = [...(calf.dewormings || [])].sort((a, b) => a.date.localeCompare(b.date));
                const nextDeworming = calf.next_deworming_date;
                const nextDewormingDays = nextDeworming
                  ? differenceInDays(parseISO(nextDeworming), startOfToday())
                  : null;
                const nextDewormingAge = nextDeworming ? dewormingAgeLabel(nextDeworming, calf.dob) : '';

                return (
                  <div
                    key={calf.id}
                    className="flex flex-col justify-between rounded-xl border border-ink-200/80 bg-white p-4 shadow-panel transition hover:shadow-md"
                  >
                    <div>
                      {/* Top Header */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-pooja-800 bg-pooja-50 px-2 py-0.5 rounded border border-pooja-200">
                              {calf.tag_number}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                calf.gender === 'female'
                                  ? 'bg-pink-50 text-pink-700 border border-pink-200'
                                  : 'bg-blue-50 text-blue-700 border border-blue-200'
                              }`}
                            >
                              {calf.gender === 'female' ? '♀ Female' : '♂ Male'}
                            </span>
                          </div>
                          <h3 className="mt-1 text-base font-bold text-ink-900">{calf.name}</h3>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleOpenEditCalf(calf)}
                            className="rounded p-1 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700"
                            title="Edit"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(calf.id)}
                            className="rounded p-1 text-ink-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Mother Badge */}
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800 border border-amber-200">
                          <Heart className="h-3 w-3 text-amber-600" />
                          Mother: <strong className="font-bold">{calf.mother_id}</strong>
                        </span>
                      </div>

                      {/* Age */}
                      <div className="mt-3.5 rounded-lg bg-ink-50/70 p-2.5 text-xs">
                        <p className="text-[10px] uppercase font-semibold text-ink-400">Age</p>
                        <p className="font-semibold text-ink-800">
                          {age.text} <span className="font-normal text-ink-500">({age.totalDays} days)</span>
                        </p>
                        <p className="text-[10px] text-ink-400">DOB: {formatDisplayDate(calf.dob)}</p>
                      </div>

                      {/* Feeding & Care details */}
                      <div className="mt-3 space-y-1.5 text-xs">
                        {feedMeta && (
                          <div className="flex items-center gap-1.5 text-ink-600">
                            <Milk className="h-3.5 w-3.5 shrink-0 text-pooja-600" />
                            <span>{feedMeta.label}</span>
                          </div>
                        )}
                        {calf.sire_details && (
                          <div className="flex items-center gap-1.5 text-ink-600 truncate">
                            <Award className="h-3.5 w-3.5 shrink-0 text-purple-600" />
                            <span className="truncate">Sire: {calf.sire_details}</span>
                          </div>
                        )}
                        {dewormings.length > 0 && (
                          <div className="flex items-start gap-1.5 text-ink-600">
                            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                            <div className="space-y-0.5">
                              {dewormings.map((entry, index) => {
                                const gap = dewormingAgeLabel(entry.date, calf.dob);
                                return (
                                  <div key={entry.date}>
                                    {ordinalLabel(index + 1)} Dewormed:{' '}
                                    <span className="font-semibold text-ink-800">{formatDisplayDate(entry.date)}</span>
                                    {entry.medicine && (
                                      <span className="text-ink-600"> · {entry.medicine}</span>
                                    )}
                                    {gap && <span className="text-ink-400"> · {gap}</span>}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                        {nextDeworming && nextDewormingDays !== null && (
                          <div
                            className={`flex items-center gap-1.5 font-medium ${
                              nextDewormingDays <= 4 ? 'text-amber-700' : 'text-ink-600'
                            }`}
                          >
                            <CalendarClock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                            <span>
                              Next Deworming:{' '}
                              <strong className="font-semibold">{formatDisplayDate(nextDeworming)}</strong>
                              {nextDewormingAge && <span className="text-ink-400"> · {nextDewormingAge}</span>}
                              <span className="text-ink-400"> · {dueDateText(nextDewormingDays)}</span>
                            </span>
                          </div>
                        )}
                        {calf.notes && (
                          <p className="rounded bg-amber-50/50 p-1.5 text-[11px] text-amber-900 border border-amber-100 italic">
                            “{calf.notes}”
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="mt-4 border-t border-ink-100 pt-3">
                      <button
                        onClick={() => {
                          setActiveTab('breeding');
                        }}
                        className="inline-flex w-full items-center justify-between text-xs font-semibold text-pooja-700 hover:text-pooja-900"
                      >
                        <span>View next breeding for mother ({calf.mother_id})</span>
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MOTHER COWS & OFFSPRING SUMMARY */}
      {effectiveTab === 'mothers' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4">
            <div className="flex items-center gap-2 text-sky-900">
              <Info className="h-5 w-5 text-sky-600" />
              <h3 className="text-sm font-bold">Cow-Calf Pedigree Directory</h3>
            </div>
            <p className="mt-1 text-xs text-sky-700">
              View each cow’s offspring, their sex, and the cow’s current breeding cycle.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {motherSummaries.map(summary => {
              const breedRecord = summary.breeding_record;
              const reproAnalysis = breedRecord ? analyzeReproductionCycle(breedRecord) : null;

              return (
                <div
                  key={summary.cow_id}
                  className="rounded-xl border border-ink-200/80 bg-white p-5 shadow-panel"
                >
                  {/* Mother Card Header */}
                  <div className="flex items-start justify-between border-b border-ink-100 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-pooja-50 text-pooja-800 font-bold text-lg border border-pooja-200">
                        {summary.cow_id}
                      </div>
                      <div>
                        <h4 className="text-base font-bold text-ink-900">{summary.cow_name}</h4>
                        <div className="flex items-center gap-2 text-xs text-ink-500">
                          <span>Total calves: <strong className="text-ink-800 font-bold">{summary.total_calves}</strong></span>
                          <span>·</span>
                          <span className="text-pink-600 font-medium">{summary.female_calves} female calves</span>
                          <span>·</span>
                          <span className="text-blue-600 font-medium">{summary.male_calves} male calves</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      {reproAnalysis ? (
                        <span
                          style={{
                            backgroundColor: reproAnalysis.statusBadge.bgColor,
                            color: reproAnalysis.statusBadge.color,
                            borderColor: reproAnalysis.statusBadge.borderColor,
                          }}
                          className="rounded border px-2.5 py-1 text-xs font-bold"
                        >
                          {reproAnalysis.statusBadge.label}
                        </span>
                      ) : (
                        <span className="rounded bg-ink-100 px-2.5 py-1 text-xs text-ink-500">
                          No breeding data
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Reproduction Snapshot */}
                  {reproAnalysis && (
                    <div className="mt-3 rounded-lg bg-paper p-3 text-xs">
                      <div className="flex items-center justify-between text-ink-700">
                        <span>Last calving: <strong>{formatDisplayDate(breedRecord?.last_calving_date)}</strong> ({reproAnalysis.daysSinceCalving} days ago)</span>
                        {reproAnalysis.isPregnant ? (
                          <span className="font-bold text-amber-700">
                            Pregnancy: {reproAnalysis.pregnancyMonth}month ({reproAnalysis.gestationDays} days)
                          </span>
                        ) : (
                          <span className="font-semibold text-pooja-700">
                            Next expected heat: {formatDisplayDate(reproAnalysis.predictedNextHeatDate)}
                          </span>
                        )}
                      </div>
                      {reproAnalysis.urgentAlert && (
                        <div className="mt-2 flex items-center gap-1.5 text-rose-700 font-medium">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span>{reproAnalysis.urgentAlert}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Offspring List */}
                  <div className="mt-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">
                      Offspring for this cow ({summary.calves.length})
                    </p>
                    {summary.calves.length === 0 ? (
                      <p className="mt-2 text-xs italic text-ink-400">No calves are recorded for this cow.</p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {summary.calves.map(calf => {
                          const age = calculateCalfAge(calf.dob);
                          const stageMeta = CALF_STAGES[calf.stage] || CALF_STAGES.milk_fed;

                          return (
                            <div
                              key={calf.id}
                              className="flex items-center justify-between rounded-lg border border-ink-100 bg-ink-50/50 p-2.5 text-xs transition hover:bg-white"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
                                  calf.gender === 'female' ? 'bg-pink-100 text-pink-700' : 'bg-blue-100 text-blue-700'
                                }`}>
                                  {calf.gender === 'female' ? '♀' : '♂'}
                                </span>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-ink-900">{calf.name}</span>
                                    <span className="font-mono text-[10px] text-ink-500">({calf.tag_number})</span>
                                  </div>
                                  <p className="text-[11px] text-ink-500">
                                    {age.text} · Born {formatDisplayDate(calf.dob)} {calf.current_weight ? `· ${calf.current_weight}kg` : ''}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <span
                                  style={{
                                    backgroundColor: stageMeta.bgColor,
                                    color: stageMeta.color,
                                    borderColor: stageMeta.borderColor,
                                  }}
                                  className="rounded border px-2 py-0.5 text-[11px] font-semibold"
                                >
                                  {stageMeta.label}
                                </span>
                                <button
                                  onClick={() => handleOpenEditCalf(calf)}
                                  className="rounded p-1 text-ink-400 hover:text-ink-700"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Card Actions */}
                  <div className="mt-4 flex items-center justify-between border-t border-ink-100 pt-3">
                    <button
                      onClick={() => handleOpenAddCalf(summary.cow_id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-pooja-700 hover:text-pooja-900"
                    >
                      <Plus className="h-3.5 w-3.5" />
                       {summary.cow_id} Add calf for
                    </button>
                    <button
                      onClick={() => handleOpenBreedingModal(summary.cow_id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-purple-700 hover:text-purple-900"
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Update Breeding Status
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PREGNANCY & BREEDING TIMELINE TRACKER */}
      {effectiveTab === 'breeding' && (
        <div className="space-y-5">
          {/* Herd header with add-cow action */}
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-ink-900">Cows ({breedingRows.length})</h4>
            <button
              onClick={() => {
                setNewCowId('');
                setIsAddCowModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Cow
            </button>
          </div>

          {/* Breeding Records Table / Timeline */}
          <div className="space-y-4">
            {breedingRows.map(({ cowId, record }) => {
              if (!record) {
                return (
                  <div
                    key={`no-breed-${cowId}`}
                    className="rounded-xl border border-dashed border-ink-300 bg-white p-5"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink-50 font-bold text-ink-500 border border-ink-200 text-lg">
                          {cowId}
                        </div>
                        <div>
                          <h4 className="text-base font-bold text-ink-900">Cow {cowId}</h4>
                          <p className="text-xs text-ink-500">No breeding or pregnancy record yet.</p>
                        </div>
                      </div>
                      <button
                        onClick={() => handleOpenBreedingModal(cowId)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-100"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        Add AI / Pregnancy Update
                      </button>
                    </div>

                    {renderAttemptHistory(cowId)}
                  </div>
                );
              }

              const analysis = analyzeReproductionCycle(record);
              const cowCalves = calves.filter(c => normalizeCowId(c.mother_id) === normalizeCowId(record.cow_id));

              return (
                <div
                  key={record.id}
                  className="rounded-xl border border-ink-200/80 bg-white p-5 shadow-panel transition hover:shadow-md"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pooja-50 font-bold text-pooja-800 border border-pooja-200 text-lg">
                        {record.cow_id}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-bold text-ink-900">Cow {record.cow_id}</h4>
                          <span
                            style={{
                              backgroundColor: analysis.statusBadge.bgColor,
                              color: analysis.statusBadge.color,
                              borderColor: analysis.statusBadge.borderColor,
                            }}
                            className="rounded border px-2.5 py-0.5 text-xs font-bold"
                          >
                            {analysis.statusBadge.label}
                          </span>
                        </div>
                        <p className="text-xs text-ink-500">
                          Last calving: <strong>{formatDisplayDate(record.last_calving_date)}</strong> · {analysis.daysSinceCalving} days ago · Total calves: {cowCalves.length}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenBreedingModal(record.cow_id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-100"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        AI / Pregnancy Update
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar & Status Visualizer */}
                  <div className="mt-4">
                    {analysis.isPregnant ? (
                      <div>
                        <div className="flex justify-between text-xs font-semibold text-amber-900">
                          <span>
                            Pregnancy progress: <strong>{analysis.pregnancyMonth} month</strong> ({analysis.gestationDays} / 280 days)
                          </span>
                          <span>
                            Days until calving: <strong>{analysis.daysUntilDelivery} days</strong> (expected: {formatDisplayDate(analysis.predictedNextCalvingDate)})
                          </span>
                        </div>
                        <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-amber-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-pooja-600 transition-all duration-500"
                            style={{ width: `${analysis.gestationProgress}%` }}
                          />
                        </div>
                        <div className="mt-1 flex justify-between text-[11px] text-ink-400">
                          <span>AI Date: {formatDisplayDate(record.ai_date)}</span>
                          <span>Dry-off date: {formatDisplayDate(analysis.predictedDryDate)}</span>
                          <span>Calving date: {formatDisplayDate(analysis.predictedNextCalvingDate)}</span>
                        </div>
                      </div>
                    ) : record.status === 'resting' ? (
                      <div>
                        <div className="flex justify-between text-xs font-semibold text-sky-900">
                          <span>
                            Rest / recovery period: <strong>{analysis.daysSinceCalving} / 50 days</strong>
                          </span>
                          <span>
                            Next expected heat: <strong>{formatDisplayDate(analysis.predictedNextHeatDate)}</strong>
                          </span>
                        </div>
                        <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-sky-100">
                          <div
                            className="h-full rounded-full bg-sky-500 transition-all duration-500"
                            style={{ width: `${analysis.restingProgress}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-sky-700">
                          {analysis.daysSinceCalving} days since calving. The first fertile heat may occur after day 50.
                        </p>
                      </div>
                    ) : record.status === 'inseminated' ? (
                      <div className="rounded-lg bg-purple-50 p-3 text-xs">
                        <div className="flex items-center justify-between text-purple-900">
                          <span>
                            AI date: <strong>{formatDisplayDate(record.ai_date)}</strong> ({analysis.daysSinceAI} days ago)
                          </span>
                          <span>Semen straw / bull: <strong>{record.ai_sire_code || '—'}</strong></span>
                          <span>Technician: <strong>{record.ai_technician || '—'}</strong></span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-purple-700">
                          <span>Heat watch (21 days): <strong>{formatDisplayDate(analysis.predictedNextHeatDate)}</strong></span>
                          <span>Pregnancy check (60 days): <strong>{record.pd_date ? formatDisplayDate(record.pd_date) : 'In 60 days'}</strong></span>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-lg bg-pooja-50 p-3 text-xs text-pooja-800">
                        <p className="font-bold">✓ Ready for AI!</p>
                        <p className="text-[11px] text-pooja-700">
                          {analysis.daysSinceCalving} days since calving. The cow may come into heat soon; consider AI with suitable semen.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Urgent Alert Banner */}
                  {analysis.urgentAlert && (
                    <div className="mt-3 flex items-center gap-2 rounded-lg bg-rose-50 p-2.5 text-xs font-semibold text-rose-800 border border-rose-200">
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                      <span>{analysis.urgentAlert}</span>
                    </div>
                  )}

                  {renderAttemptHistory(record.cow_id)}

                  {record.notes && (
                    <p className="mt-3 text-xs text-ink-500 italic">
                      Notes: “{record.notes}”
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: COW HEALTH & TREATMENT RECORDS */}
      {effectiveTab === 'health' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-ink-900">Cow Health & Treatment History</h3>
              <p className="mt-1 text-xs text-ink-500">Record illnesses, vaccines, medicines, dosage, and veterinary visits for each cow.</p>
            </div>
            <button
              type="button"
              onClick={() => handleOpenHealthModal()}
              disabled={cowList.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-pooja-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-pooja-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> Add Health Record
            </button>
          </div>

          {healthRecords.length === 0 ? (
            <div className="rounded-xl border border-dashed border-ink-300 bg-white p-8 text-center">
              <ShieldCheck className="mx-auto h-8 w-8 text-ink-300" />
              <p className="mt-2 text-sm font-semibold text-ink-700">No cow health records yet</p>
              <p className="mt-1 text-xs text-ink-500">Add an illness, vaccine, treatment, or checkup to start the health history.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {healthRecords.map(record => (
                <article key={record.id} className="rounded-xl border border-ink-200 bg-white p-4 shadow-panel">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-ink-900">Cow {normalizeCowId(record.cow_id)}</h4>
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          {HEALTH_RECORD_TYPE_LABELS[record.record_type]}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-500">{formatDisplayDate(record.event_date)}</p>
                    </div>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => handleOpenHealthModal(record)} className="rounded p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-800" aria-label="Edit health record">
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => handleDeleteHealthRecord(record)} className="rounded p-1.5 text-ink-400 hover:bg-red-50 hover:text-red-700" aria-label="Delete health record">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1.5 text-xs text-ink-700">
                    {record.condition && <p><strong>Illness / condition:</strong> {record.condition}</p>}
                    {record.vaccine_name && <p><strong>Vaccine:</strong> {record.vaccine_name}</p>}
                    {record.medicine && <p><strong>Medicine / treatment:</strong> {record.medicine}{record.dosage ? ` · ${record.dosage}` : ''}</p>}
                    {record.provider && <p><strong>Provided by:</strong> {record.provider}</p>}
                    {record.notes && <p className="pt-1 text-ink-500">{record.notes}</p>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CALF FEEDING & CARE GUIDE */}
      {effectiveTab === 'feeding' && (
        <div className="space-y-6">
          {/* Interactive Age-based feeding simulator */}
          <div className="rounded-xl border border-pooja-200 bg-pooja-50/70 p-5 shadow-panel">
            <div className="flex items-center gap-2 text-pooja-800">
              <Milk className="h-5 w-5 text-pooja-700" />
              <h3 className="text-base font-bold">Calf Feeding Guide</h3>
            </div>
            <p className="mt-1 text-xs text-pooja-800">
              Feeding guidance by age, including milk quantities, calf starter, fodder, and vaccination.
            </p>

            {/* Slider to change calf age */}
            <div className="mt-4 rounded-xl bg-white p-4 shadow-sm border border-pooja-100">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-ink-800">
                  Select calf age: <span className="text-pooja-700 font-extrabold text-sm">{guideAgeDays} days</span> ({Math.round(guideAgeDays / 30)} months)
                </label>
                <div className="flex gap-1.5">
                  {[2, 15, 45, 90, 150].map(d => (
                    <button
                      key={d}
                      onClick={() => setGuideAgeDays(d)}
                      className={`rounded px-2 py-1 text-[11px] font-semibold transition ${
                        guideAgeDays === d ? 'bg-pooja-700 text-white' : 'bg-ink-100 text-ink-700 hover:bg-ink-200'
                      }`}
                    >
                      {d <= 3 ? 'Day 1-3' : d <= 30 ? '1 month' : d <= 90 ? '2–3 months' : '4+ months'}
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="range"
                min="1"
                max="180"
                value={guideAgeDays}
                onChange={e => setGuideAgeDays(Number(e.target.value))}
                className="mt-3 w-full accent-pooja-600"
              />

              {/* Dynamic Guide Result */}
              {(() => {
                const guide = getCalfFeedingGuide(guideAgeDays);
                return (
                  <div className="mt-4 rounded-xl border border-ink-200/60 bg-paper p-4 space-y-3">
                    <h4 className="text-sm font-bold text-ink-900 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-pooja-600" />
                      {guide.title}
                    </h4>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-lg bg-white p-3 border border-ink-100">
                        <p className="text-[10px] font-bold uppercase text-ink-400">Daily Milk</p>
                        <p className="text-lg font-bold text-blue-700">
                          {guide.milkPerDay > 0 ? `${guide.milkPerDay} Litres / day` : 'Weaned'}
                        </p>
                        <p className="text-[11px] text-ink-500">{guide.frequency}</p>
                      </div>

                      <div className="rounded-lg bg-white p-3 border border-ink-100">
                        <p className="text-[10px] font-bold uppercase text-ink-400">Solid Feed (Starter / Fodder)</p>
                        <p className="text-xs font-semibold text-ink-800">{guide.solidDiet}</p>
                      </div>

                      <div className="rounded-lg bg-white p-3 border border-ink-100">
                        <p className="text-[10px] font-bold uppercase text-ink-400">Deworming & Vaccination</p>
                        <p className="text-xs font-semibold text-pooja-800">{guide.deworming}</p>
                      </div>
                    </div>

                    <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 border border-amber-200/60">
                      <strong>💡 Care tip:</strong> {guide.tips}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Farm Calf Milk Consumption Summary */}
          <div className="rounded-xl border border-ink-200/80 bg-white p-5 shadow-panel">
            <h4 className="text-sm font-bold text-ink-900">Daily Milk Consumption by Calves</h4>
            <p className="text-xs text-ink-500">Daily milk intake for all {calfStats.milkFed} milk-fed calves:</p>

            <div className="mt-3 flex items-center gap-4 rounded-lg bg-blue-50/60 p-3 border border-blue-100">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white font-bold text-xl">
                🥛
              </div>
              <div>
                <p className="text-xs font-semibold text-blue-900">Total Daily Calf Milk</p>
                <p className="text-2xl font-bold text-blue-950">{calfStats.totalDailyMilkFed.toFixed(1)} Litres / day</p>
                <p className="text-[11px] text-blue-700">Morning ~{(calfStats.totalDailyMilkFed / 2).toFixed(1)}L + Evening ~{(calfStats.totalDailyMilkFed / 2).toFixed(1)}L</p>
              </div>
            </div>
          </div>

          {/* Vaccination Schedule Table */}
          <div className="rounded-xl border border-ink-200/80 bg-white p-5 shadow-panel">
            <h4 className="text-sm font-bold text-ink-900">Calf Vaccination Schedule</h4>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-ink-200 bg-ink-50 text-ink-600">
                    <th className="px-3 py-2 font-semibold">Age</th>
                    <th className="px-3 py-2 font-semibold">Vaccine / Medicine</th>
                    <th className="px-3 py-2 font-semibold">Purpose / Disease</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  <tr>
                    <td className="px-3 py-2 font-medium">Day 1 (within 1 hour of birth)</td>
                    <td className="px-3 py-2 font-bold text-amber-800">Colostrum</td>
                    <td className="px-3 py-2 text-ink-600">Supports immunity; apply tincture to the navel</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium">Day 7 - 10</td>
                    <td className="px-3 py-2 font-bold text-blue-800">Piperazine / Albendazole syrup</td>
                    <td className="px-3 py-2 text-ink-600">First dose against roundworms</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium">1 month (30 days)</td>
                    <td className="px-3 py-2 font-bold text-blue-800">Fenbendazole / second deworming</td>
                    <td className="px-3 py-2 text-ink-600">Control intestinal worms and support weight gain</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium">3–4 months</td>
                    <td className="px-3 py-2 font-bold text-pooja-800">FMD vaccine</td>
                    <td className="px-3 py-2 text-ink-600">Protection against FMD (booster after 1 month)</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium">4–8 months (female calves only)</td>
                    <td className="px-3 py-2 font-bold text-purple-800">Brucellosis (Cotton Strain-19)</td>
                    <td className="px-3 py-2 text-ink-600">One-time vaccine to help prevent infertility and abortion</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-medium">6 months</td>
                    <td className="px-3 py-2 font-bold text-indigo-800">HS + BQ</td>
                    <td className="px-3 py-2 text-ink-600">Annual vaccination before the monsoon</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: ADD / EDIT CALF */}
      {isCalfModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-ink-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-ink-900">
                  {editingCalf ? 'Edit Calf Record' : 'Add Calf Record'}
                </h3>
                <p className="text-xs text-ink-500">Enter the tag, mother, gender, breed, and feeding details.</p>
              </div>
              <button
                onClick={() => setIsCalfModalOpen(false)}
                className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCalf} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800 border border-rose-200">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-ink-700">Tag Number *</label>
                  <input
                    type="text"
                    required
                    value={formTag}
                    onChange={e => setFormTag(e.target.value)}
                    placeholder="CLF-01"
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-ink-700">Calf Name</label>
                  <input
                    type="text"
                    value={formName}
                    onChange={e => setFormName(e.target.value)}
                    placeholder="Gauri, Nandi..."
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="text-xs font-semibold text-ink-700">Mother Cow *</label>
                  <select
                    value={isNewMother ? '__new__' : formMotherId}
                    onChange={e => {
                      const value = e.target.value;
                      if (value === '__new__') {
                        setIsNewMother(true);
                        setFormMotherId('');
                      } else {
                        setIsNewMother(false);
                        setFormMotherId(value);
                      }
                    }}
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                  >
                    <option value="" disabled>Select mother cow</option>
                    {cowList.map(cowId => (
                      <option key={cowId} value={cowId}>{cowId}</option>
                    ))}
                    <option value="__new__">+ Add new cow</option>
                  </select>
                  {isNewMother && (
                    <input
                      type="text"
                      required
                      autoFocus
                      value={formMotherId}
                      onChange={e => setFormMotherId(e.target.value)}
                      placeholder="Enter new cow name / tag"
                      className="mt-2 w-full rounded-lg border border-pooja-300 bg-pooja-50/40 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                    />
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-ink-700">Gender *</label>
                  <select
                    value={formGender}
                    onChange={e => setFormGender(e.target.value as CalfGender)}
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                  >
                    <option value="female">♀ Female</option>
                    <option value="male">♂ Male</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-ink-700">Date of Birth *</label>
                  <input
                    type="date"
                    required
                    value={formDob}
                    onChange={e => setFormDob(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-ink-700">Breed</label>
                  <select
                    value={formBreed}
                    onChange={e => setFormBreed(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                  >
                    {CALF_BREEDS.map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-ink-700">Current Stage</label>
                  <select
                    value={formStage}
                    onChange={e => setFormStage(e.target.value as CalfStage)}
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                  >
                    {Object.entries(CALF_STAGES).map(([k, meta]) => (
                      <option key={k} value={k}>{meta.label} - {meta.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Weights and Milk Feeding */}
              <div className="rounded-xl bg-ink-50 p-3.5 space-y-3">
                <p className="text-xs font-bold text-ink-900">Feeding & Weight</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="text-[11px] font-semibold text-ink-700">Birth Weight (kg)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={formBirthWeight}
                      onChange={e => setFormBirthWeight(e.target.value)}
                      placeholder="32"
                      className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-ink-700">Current Weight (kg)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={formCurrentWeight}
                      onChange={e => setFormCurrentWeight(e.target.value)}
                      placeholder="45"
                      className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-ink-700">Daily Milk (L/day)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={formMilkIntake}
                      onChange={e => setFormMilkIntake(e.target.value)}
                      placeholder="4.0"
                      className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-semibold text-ink-700">Feed Type</label>
                    <select
                      value={formFeedType}
                      onChange={e => setFormFeedType(e.target.value as CalfFeedType)}
                      className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      {Object.entries(CALF_FEED_TYPES).map(([k, meta]) => (
                        <option key={k} value={k}>{meta.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 text-xs font-semibold text-ink-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formColostrumFed}
                        onChange={e => setFormColostrumFed(e.target.checked)}
                        className="h-4 w-4 rounded accent-pooja-700"
                      />
                      Colostrum was fed within the first hour after birth
                    </label>
                  </div>
                </div>
              </div>

              {/* Health and Sire */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-ink-700">Health Status</label>
                  <select
                    value={formHealth}
                    onChange={e => setFormHealth(e.target.value as CalfHealthStatus)}
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                  >
                    {Object.entries(CALF_HEALTH_STATUSES).map(([k, meta]) => (
                      <option key={k} value={k}>{meta.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-ink-700">Deworming (Date + Medicine)</label>
                  <div className="mt-1 space-y-2">
                    <input
                      type="date"
                      value={formDewormingDate}
                      onChange={e => setFormDewormingDate(e.target.value)}
                      className="w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={formDewormingMedicine}
                      onChange={e => setFormDewormingMedicine(e.target.value)}
                      placeholder="Medicine name (e.g. Albendazole)"
                      className="w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                    />
                    <div>
                      <label className="text-[11px] font-semibold text-ink-600">Next Deworming Date</label>
                      <input
                        type="date"
                        value={formNextDewormingDate}
                        onChange={e => setFormNextDewormingDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddDeworming}
                      className="w-full rounded-lg border border-pooja-200 bg-pooja-50 px-3 py-2 text-xs font-semibold text-pooja-800 hover:bg-pooja-100"
                    >
                      + Add Deworming
                    </button>
                  </div>
                  {formDewormings.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {formDewormings.map((entry, index) => (
                        <span
                          key={entry.date}
                          className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800"
                        >
                          {ordinalLabel(index + 1)}: {formatDisplayDate(entry.date)}
                          {entry.medicine && <span className="font-normal">· {entry.medicine}</span>}
                          <button
                            type="button"
                            onClick={() => handleRemoveDeworming(entry.date)}
                            className="text-blue-500 hover:text-blue-800"
                            title="Remove"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-700">Bull / Semen Details</label>
                <input
                  type="text"
                  value={formSire}
                  onChange={e => setFormSire(e.target.value)}
                  placeholder="ABS Sexed Semen Bull #402..."
                  className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-700">Vaccines Given</label>
                <input
                  type="text"
                  value={formVaccines}
                  onChange={e => setFormVaccines(e.target.value)}
                  placeholder="Colostrum, Vitamin AD3, FMD..."
                  className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-700">Notes</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={e => setFormNotes(e.target.value)}
                  placeholder="Additional notes..."
                  className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-ink-100 pt-4">
                <button
                  type="button"
                  onClick={() => setIsCalfModalOpen(false)}
                  className="rounded-lg border border-ink-200 px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-pooja-800 px-5 py-2 text-xs font-semibold text-white hover:bg-pooja-900 disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : 'Save Calf'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD COW TO HERD */}
      {isAddCowModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-ink-900">Add Cow</h3>
              <button
                onClick={() => setIsAddCowModalOpen(false)}
                className="rounded-lg p-1 text-ink-400 hover:bg-ink-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-ink-500">
              Nayi cow ka naam ya tag daalo — ye Mothers & Breeding tracker me aa jayegi.
            </p>
            <form onSubmit={handleAddCow} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-ink-700">Cow Name / Tag *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newCowId}
                  onChange={e => setNewCowId(e.target.value)}
                  placeholder="e.g. G9 or Lakshmi"
                  className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddCowModalOpen(false)}
                  className="rounded-lg border border-ink-200 px-4 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-pooja-600 px-4 py-2 text-sm font-semibold text-white hover:bg-pooja-700"
                >
                  Add Cow
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* COW HEALTH RECORD MODAL */}
      {isHealthModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-ink-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-ink-900">{editingHealthRecord ? 'Edit Health Record' : 'Add Cow Health Record'}</h3>
                <p className="text-xs text-ink-500">Record illness, vaccination, medicine, or a health checkup.</p>
              </div>
              <button type="button" onClick={() => setIsHealthModalOpen(false)} className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700" aria-label="Close health form">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHealthRecord} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-ink-700">Cow *</label>
                  <select required value={healthCowId} onChange={event => setHealthCowId(event.target.value)} className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm">
                    <option value="" disabled>Select a cow</option>
                    {Array.from(new Set([...cowList, ...(healthCowId ? [healthCowId] : [])])).map(cowId => (
                      <option key={cowId} value={cowId}>Cow {cowId}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-700">Date *</label>
                  <input required type="date" value={healthEventDate} onChange={event => setHealthEventDate(event.target.value)} className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm" />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-700">Record type *</label>
                <select value={healthRecordType} onChange={event => setHealthRecordType(event.target.value as CowHealthRecordType)} className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm">
                  {Object.entries(HEALTH_RECORD_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-700">Illness / condition</label>
                <input value={healthCondition} onChange={event => setHealthCondition(event.target.value)} placeholder="e.g. fever, mastitis, foot-and-mouth" className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm" />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-ink-700">Vaccination name</label>
                  <input value={healthVaccine} onChange={event => setHealthVaccine(event.target.value)} placeholder="Vaccine name" className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-700">Medicine / treatment</label>
                  <input value={healthMedicine} onChange={event => setHealthMedicine(event.target.value)} placeholder="Medicine or treatment given" className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-ink-700">Dosage / duration</label>
                  <input value={healthDosage} onChange={event => setHealthDosage(event.target.value)} placeholder="e.g. 5 ml, twice daily for 3 days" className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-700">Vet / provider</label>
                  <input value={healthProvider} onChange={event => setHealthProvider(event.target.value)} placeholder="Veterinarian or provider name" className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm" />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-700">Notes</label>
                <textarea rows={2} value={healthNotes} onChange={event => setHealthNotes(event.target.value)} placeholder="Symptoms, follow-up date, or other details" className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm" />
              </div>

              {healthFormError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{healthFormError}</p>}

              <div className="flex justify-end gap-2 border-t border-ink-100 pt-4">
                <button type="button" onClick={() => setIsHealthModalOpen(false)} className="rounded-lg border border-ink-200 px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50">Cancel</button>
                <button type="submit" disabled={isSaving} className="rounded-lg bg-pooja-800 px-5 py-2 text-xs font-semibold text-white hover:bg-pooja-900 disabled:opacity-50">
                  {isSaving ? 'Saving...' : 'Save Health Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: BREEDING & PREGNANCY UPDATE MODAL */}
      {isBreedingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-ink-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-ink-900">
                  Cow Breeding & Pregnancy
                </h3>
                <p className="text-xs text-ink-500">Track heat, AI, and expected calving dates.</p>
              </div>
              <button
                onClick={() => setIsBreedingModalOpen(false)}
                className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBreeding} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-ink-700">Cow *</label>
                  <select
                    required
                    value={bFormCowId}
                    onChange={e => {
                      const cid = e.target.value;
                      setBFormCowId(cid);
                      const rec = breedingRecords.find(b => normalizeCowId(b.cow_id) === normalizeCowId(cid));
                      setEditingBreeding(rec || null);
                      if (rec) {
                        setBFormLastCalvingDate(rec.last_calving_date);
                        setBFormStatus(rec.status);
                        setBFormLastHeatDate(rec.last_heat_date || '');
                        setBFormAiDate(rec.ai_date || '');
                        setBFormAiSireCode(rec.ai_sire_code || '');
                        setBFormAiTechnician(rec.ai_technician || '');
                        setBFormPdDate(rec.pd_date || '');
                        setBFormIsPregnant(rec.is_pregnant ?? (rec.status === 'confirmed_pregnant'));
                        setBFormNotes(rec.notes || '');
                      } else {
                        setBFormLastCalvingDate(format(new Date(), 'yyyy-MM-dd'));
                        setBFormStatus('resting');
                        setBFormLastHeatDate('');
                        setBFormAiDate('');
                        setBFormAiSireCode('');
                        setBFormAiTechnician('');
                        setBFormPdDate('');
                        setBFormIsPregnant(false);
                        setBFormNotes('');
                      }
                    }}
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                  >
                    <option value="" disabled>Select a cow</option>
                    {Array.from(new Set([...cowList, ...(bFormCowId ? [bFormCowId] : [])])).map(cowId => (
                      <option key={cowId} value={cowId}>Cow {cowId}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-ink-700">Last Calving Date *</label>
                  <input
                    type="date"
                    required
                    value={bFormLastCalvingDate}
                    onChange={e => setBFormLastCalvingDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-700">Current Breeding Status *</label>
                <select
                  value={bFormStatus}
                  onChange={e => {
                    const st = e.target.value as CowBreedingStatus;
                    setBFormStatus(st);
                    if (st === 'confirmed_pregnant') {
                      setBFormIsPregnant(true);
                    }
                  }}
                  className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm font-semibold text-ink-900"
                >
                  {Object.entries(BREEDING_STATUS_META).map(([k, meta]) => (
                    <option key={k} value={k}>{meta.label} ({meta.label})</option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-ink-500">
                  {BREEDING_STATUS_META[bFormStatus]?.description}
                </p>
              </div>

              <div className="rounded-xl bg-purple-50/60 p-3.5 space-y-3 border border-purple-100">
                <p className="text-xs font-bold text-purple-900">AI & Semen Details</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-semibold text-ink-700">Heat Date</label>
                    <input
                      type="date"
                      value={bFormLastHeatDate}
                      onChange={e => setBFormLastHeatDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-ink-700">AI Date</label>
                    <input
                      type="date"
                      value={bFormAiDate}
                      onChange={e => setBFormAiDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] font-semibold text-ink-700">Semen Straw / Sire Code</label>
                    <input
                      type="text"
                      value={bFormAiSireCode}
                      onChange={e => setBFormAiSireCode(e.target.value)}
                      placeholder="e.g. ABS HF Bull #402"
                      className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-ink-700">Veterinarian / AI Technician</label>
                    <input
                      type="text"
                      value={bFormAiTechnician}
                      onChange={e => setBFormAiTechnician(e.target.value)}
                      placeholder="e.g. Dr. Verma"
                      className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Pregnancy Check */}
              <div className="rounded-xl bg-amber-50/60 p-3.5 space-y-3 border border-amber-100">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-amber-950">Pregnancy Diagnosis</p>
                  <label className="flex items-center gap-2 text-xs font-bold text-amber-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bFormIsPregnant}
                      onChange={e => {
                        const val = e.target.checked;
                        setBFormIsPregnant(val);
                        if (val) setBFormStatus('confirmed_pregnant');
                      }}
                      className="h-4 w-4 rounded accent-amber-600"
                    />
                    Pregnancy Confirmed
                  </label>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-ink-700">Pregnancy Diagnosis Date</label>
                  <input
                    type="date"
                    value={bFormPdDate}
                    onChange={e => setBFormPdDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-700">Notes / Treatment</label>
                <textarea
                  rows={2}
                  value={bFormNotes}
                  onChange={e => setBFormNotes(e.target.value)}
                  placeholder="Medication, mineral mix, or other details..."
                  className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                />
              </div>

              {breedingFormError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {breedingFormError}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-ink-100 pt-4">
                <button
                  type="button"
                  onClick={() => setIsBreedingModalOpen(false)}
                  className="rounded-lg border border-ink-200 px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-pooja-800 px-5 py-2 text-xs font-semibold text-white hover:bg-pooja-900"
                >
                  {isSaving ? 'Saving...' : 'Save Breeding Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BREEDING ATTEMPT MODAL (repeat AI / heat) */}
      {isAttemptModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-ink-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-ink-900">Add Breeding Attempt</h3>
                <p className="text-xs text-ink-500">Repeat AI, heat, or pregnancy-check — old dates stay in history.</p>
              </div>
              <button
                onClick={() => setIsAttemptModalOpen(false)}
                className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAttempt} className="mt-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-ink-700">Cow *</label>
                <select
                  required
                  value={attemptCowId}
                  onChange={e => setAttemptCowId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm focus:border-pooja-600 focus:outline-none"
                >
                  <option value="" disabled>Select a cow</option>
                  {cowList.map(cowId => (
                    <option key={cowId} value={cowId}>Cow {cowId}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-ink-700">Heat Date</label>
                  <input
                    type="date"
                    value={aFormHeatDate}
                    onChange={e => setAFormHeatDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-700">AI Date</label>
                  <input
                    type="date"
                    value={aFormAiDate}
                    onChange={e => setAFormAiDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-ink-700">Semen Straw / Sire</label>
                  <input
                    type="text"
                    value={aFormSire}
                    onChange={e => setAFormSire(e.target.value)}
                    placeholder="e.g. ABS HF Bull #402"
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink-700">Technician</label>
                  <input
                    type="text"
                    value={aFormTechnician}
                    onChange={e => setAFormTechnician(e.target.value)}
                    placeholder="e.g. Dr. Verma"
                    className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-700">Result *</label>
                <select
                  value={aFormResult}
                  onChange={e => setAFormResult(e.target.value as CowBreedingAttemptResult)}
                  className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm font-semibold text-ink-900"
                >
                  <option value="pending">AI done — awaiting result</option>
                  <option value="pregnant">Pregnant</option>
                  <option value="not_pregnant">Not pregnant</option>
                  <option value="repeat_heat">Repeat heat / came back in heat</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-ink-700">Notes</label>
                <textarea
                  rows={2}
                  value={aFormNotes}
                  onChange={e => setAFormNotes(e.target.value)}
                  placeholder="Any extra details..."
                  className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm"
                />
              </div>

              {attemptFormError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {attemptFormError}
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-ink-100 pt-4">
                <button
                  type="button"
                  onClick={() => setIsAttemptModalOpen(false)}
                  className="rounded-lg border border-ink-200 px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-pooja-800 px-5 py-2 text-xs font-semibold text-white hover:bg-pooja-900"
                >
                  {isSaving ? 'Saving...' : 'Save Attempt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE ATTEMPT CONFIRMATION */}
      {deleteAttemptId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl text-center">
            <Trash2 className="mx-auto h-10 w-10 text-rose-500" />
            <h4 className="mt-3 text-base font-bold text-ink-900">Delete Breeding Attempt?</h4>
            <p className="mt-1 text-xs text-ink-500">This attempt will be removed from the cow's history.</p>
            <div className="mt-5 flex justify-center gap-2">
              <button
                onClick={() => setDeleteAttemptId(null)}
                className="rounded-lg border border-ink-200 px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteAttempt(deleteAttemptId)}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION DIALOG */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl text-center">
            <Trash2 className="mx-auto h-10 w-10 text-rose-500" />
            <h4 className="mt-3 text-base font-bold text-ink-900">Delete Calf Record?</h4>
            <p className="mt-1 text-xs text-ink-500">
              Are you sure you want to delete this calf record? This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="rounded-lg border border-ink-200 px-4 py-2 text-xs font-semibold text-ink-700 hover:bg-ink-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteCalf(deleteConfirmId)}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
