import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';

export const SUPABASE_URL = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SUPABASE_URL)
  || (typeof localStorage !== 'undefined' ? localStorage.getItem('chewchecker_supabase_url') : null)
  || 'https://zktnnwlkkmamzctuzano.supabase.co';

export const SUPABASE_ANON_KEY = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_SUPABASE_ANON_KEY)
  || (typeof localStorage !== 'undefined' ? localStorage.getItem('chewchecker_supabase_anon_key') : null)
  || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InprdG5ud2xra21hbXpjdHV6YW5vIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk3ODU5NDEsImV4cCI6MjEwNTM2MTk0MX0.iETlSKThgYvfNNIxTurOk8FlcC8h6d1RdwEWLY9devg';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/**
 * Direct Login against Supabase `users` table
 */
export async function supabaseLogin(email, password) {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .ilike('email', email.trim())
      .single();

    if (error || !data) {
      return { success: false, message: 'Invalid email or user not found' };
    }

    if (!data.is_active) {
      return { success: false, message: 'Account is deactivated' };
    }

    // Verify bcrypt hash or plain fallback
    let match = false;
    try {
      if (data.password_hash && data.password_hash.startsWith('$2')) {
        match = bcrypt.compareSync(password, data.password_hash);
      }
    } catch (e) {
      match = false;
    }

    if (!match && data.password_hash === password) {
      match = true;
    }

    if (!match) {
      return { success: false, message: 'Incorrect password' };
    }

    return {
      success: true,
      user: {
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role.toUpperCase(),
        mobileNumber: data.mobile_number,
        address: data.address,
        profilePicturePath: data.profile_picture_path
      },
      token: 'sb_' + btoa(data.id + ':' + data.email)
    };
  } catch (err) {
    console.error('Supabase login error:', err);
    return { success: false, message: err.message || 'Login connection failed' };
  }
}

/**
 * Strict Real Email & Educational Domain Validation
 * Accepts:
 *  - Official @gmail.com accounts
 *  - Any valid commercial domain ending in .com (e.g. @... .com)
 *  - Any educational / academic domain:
 *      * .edu / .edu.* (e.g. harvard.edu, school.edu.in, etc.)
 *      * .ac.* / .ac.in / .ac.uk / .ac.jp (e.g. kce.ac.in, oxford.ac.uk, etc.)
 *      * .school / .college / .university
 *  - Valid standard global top-level domains: .org, .net, .in, .co.in, .gov, .io, etc.
 * Rejects:
 *  - Malformed email strings (missing @, missing dot, spaces, consecutive dots '..', missing TLD)
 *  - Disposable, temporary, throwaway, or fake email domains (tempmail, mailinator, etc.)
 *  - Placeholder / dummy usernames (test, dummy, fake, asdf, etc.)
 */
export function isValidEmailDomain(email) {
  if (!email || typeof email !== 'string') return false;
  const clean = email.trim().toLowerCase();

  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(clean)) return false;
  if (clean.includes('..')) return false;

  const parts = clean.split('@');
  if (parts.length !== 2) return false;
  const [userPart, domainPart] = parts;

  if (userPart.length < 2) return false;

  // Disallow generic placeholder / dummy usernames
  const blockedUsernames = ['test', 'asdf', 'fake', 'dummy', 'temp', 'sample', 'example', 'null', 'undefined', 'qwert'];
  if (blockedUsernames.includes(userPart)) {
    return false;
  }

  // Blacklist of disposable, throwaway, or fake email domains
  const blockedDomainKeywords = [
    'tempmail', 'temp-mail', 'mailinator', '10minutemail', 'guerrillamail',
    'trashmail', 'sharklasers', 'dispostable', 'getairmail', 'yopmail',
    'throwawaymail', 'fakemail', 'mohmal', 'burnermail', 'mytemp',
    'crazymailing', 'armyspy', 'cuvox', 'dayrep', 'einrot', 'fleckens',
    'gustr', 'jourrapide', 'rhyta', 'superrito', 'teleworm', 'tinemail',
    'spambox', 'emailondeck', 'fakeinbox', 'generator.email', 'dropmail',
    'nada.ltd', 'inboxkitten', 'getnada', 'example.com', 'test.com',
    'fake.com', 'dummy.com', 'localhost', 'invalid'
  ];

  if (blockedDomainKeywords.some(bad => domainPart === bad || domainPart.includes(bad))) {
    return false;
  }

  // Check educational / institutional domains (e.g. kce.ac.in, harvard.edu, oxford.ac.uk, school.edu.in)
  const isEducational = 
    domainPart.endsWith('.edu') || 
    domainPart.includes('.edu.') ||
    domainPart.endsWith('.ac.in') || 
    domainPart.includes('.ac.') || 
    domainPart.endsWith('.ac.uk') ||
    domainPart.endsWith('.school') || 
    domainPart.includes('.school.') ||
    domainPart.endsWith('.college') ||
    domainPart.endsWith('.university');

  // Check valid commercial / global domains: e.g. @... .com, @... .org, @... .net, @... .in, etc.
  const isValidTld = domainPart.endsWith('.com') ||
    domainPart.endsWith('.org') ||
    domainPart.endsWith('.net') ||
    domainPart.endsWith('.in') ||
    domainPart.endsWith('.co.in') ||
    domainPart.endsWith('.gov') ||
    domainPart.endsWith('.io');

  return isEducational || isValidTld;
}

/**
 * Direct Registration in Supabase `users` table
 */
export async function supabaseRegister(name, email, password, role = 'PARENT') {
  try {
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmailDomain(cleanEmail)) {
      return { success: false, message: 'Please enter a valid email address (e.g. name@gmail.com, @... .com, or institutional .ac.in / .edu domain)' };
    }

    // Check if user already exists
    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .ilike('email', cleanEmail)
      .maybeSingle();

    if (existing) {
      return { success: false, message: 'An account with this email already exists' };
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    const { data, error } = await supabase
      .from('users')
      .insert([
        {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password_hash: passwordHash,
          role: role.toUpperCase(),
          is_active: true
        }
      ])
      .select()
      .single();

    if (error || !data) {
      return { success: false, message: error?.message || 'Failed to create user account' };
    }

    return {
      success: true,
      user: {
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role.toUpperCase()
      },
      token: 'sb_' + btoa(data.id + ':' + data.email)
    };
  } catch (err) {
    console.error('Supabase register error:', err);
    return { success: false, message: err.message || 'Registration failed' };
  }
}

/**
 * Update Profile in Supabase
 */
export async function supabaseUpdateProfile(userId, profileData) {
  try {
    const updatePayload = {
      name: profileData.name,
      email: profileData.email,
      mobile_number: profileData.mobileNumber,
      address: profileData.address
    };

    if (profileData.password) {
      const salt = bcrypt.genSaltSync(10);
      updatePayload.password_hash = bcrypt.hashSync(profileData.password, salt);
    }

    const { data, error } = await supabase
      .from('users')
      .update(updatePayload)
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    return { success: true, user: data };
  } catch (err) {
    console.error('Supabase update profile error:', err);
    return { success: false, message: err.message };
  }
}

/**
 * Fetch Schools list directly from Supabase
 */
export async function supabaseGetSchools() {
  try {
    const { data, error } = await supabase
      .from('schools')
      .select('id, name')
      .order('name', { ascending: true });
    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error('Supabase fetch schools error:', err);
    throw err;
  }
}

/**
 * Fetch Children for Parent
 */
export async function supabaseGetParentChildren(parentId) {
  try {
    if (!parentId) return [];
    const { data, error } = await supabase
      .from('parent_student')
      .select(`
        relationship,
        is_primary,
        student:students (
          id,
          name,
          student_code,
          gender,
          date_of_birth,
          blood_group,
          height_cm,
          weight_kg,
          roll_number,
          school_id,
          class_id,
          box_length,
          box_width,
          box_depth,
          box_volume,
          box_shape,
          box_compartments,
          daily_calories,
          daily_protein,
          daily_carbs,
          daily_fat,
          daily_fiber,
          lunch_calories,
          lunch_protein,
          lunch_carbs,
          lunch_fat,
          lunch_fiber,
          class:classes (
            id,
            class_name,
            section,
            class_code,
            teacher:teacher_id (
              id,
              name,
              email
            )
          ),
          school:schools (
            id,
            name
          )
        )
      `)
      .eq('parent_id', parentId);

    if (error) throw error;

    return (data || []).map(row => {
      const s = row.student || {};
      const c = s.class || {};
      const sc = s.school || {};
      const t = c.teacher || {};
      const resolvedTeacherName = t.name || null;
      const classNameFormatted = c.class_name
        ? (c.section ? `${c.class_name} - ${c.section}` : c.class_name)
        : null;
      return {
        id: s.id,
        studentId: s.id,
        name: s.name,
        studentCode: s.student_code,
        gender: s.gender || null,
        dateOfBirth: s.date_of_birth || null,
        bloodGroup: s.blood_group || null,
        heightCm: s.height_cm,
        weightKg: s.weight_kg,
        rollNumber: s.roll_number || null,
        className: classNameFormatted,
        classCode: c.class_code || null,
        classId: c.id || null,
        teacherId: t.id || null,
        teacherEmail: t.email || '',
        studentClass: c.id ? {
          id: c.id,
          className: c.class_name || null,
          classCode: c.class_code || null,
          section: c.section || null,
          teacherName: resolvedTeacherName
        } : null,
        teacherName: resolvedTeacherName,
        schoolName: sc.name || null,
        schoolId: sc.id || null,
        relationship: row.relationship || null,
        lunchboxLength: s.box_length || null,
        lunchboxWidth: s.box_width || null,
        lunchboxDepth: s.box_depth || null,
        lunchboxCapacity: s.box_volume || null,
        lunchboxShape: s.box_shape || null,
        lunchboxCompartments: s.box_compartments || null,
        dailyTarget: {
          calories: s.daily_calories ?? null,
          protein: s.daily_protein ?? null,
          carbs: s.daily_carbs ?? null,
          fat: s.daily_fat ?? null,
          fiber: s.daily_fiber ?? null
        },
        lunchTarget: {
          calories: s.lunch_calories ?? null,
          protein: s.lunch_protein ?? null,
          carbs: s.lunch_carbs ?? null,
          fat: s.lunch_fat ?? null,
          fiber: s.lunch_fiber ?? null
        }
      };
    });
  } catch (err) {
    console.error('Supabase fetch parent children error:', err);
    return [];
  }
}

/**
 * Add Child for Parent
 */
export async function supabaseAddChild(parentId, childData) {
  let createdStudentId = null;
  try {
    if (!parentId) {
      throw new Error('Authentication required to register a child profile.');
    }

    const cleanName = (childData.name || '').trim();
    if (!cleanName) {
      throw new Error("Child's full name is required.");
    }

    // Explicit relationship selection required by parent_student NOT NULL schema
    const cleanRelationship = (childData.relationship || '').trim().toUpperCase();
    const allowedRelationships = ['MOTHER', 'FATHER', 'GUARDIAN'];
    if (!cleanRelationship || !allowedRelationships.includes(cleanRelationship)) {
      throw new Error('Please select your relationship to the child (Mother, Father, or Guardian).');
    }

    // Prevent duplicate child creation for the same parent on retry
    if (childData.dateOfBirth) {
      const { data: existingLinks, error: dupErr } = await supabase
        .from('parent_student')
        .select('student:students(id, name, date_of_birth, student_code)')
        .eq('parent_id', parentId);
      if (!dupErr && Array.isArray(existingLinks)) {
        const duplicate = existingLinks.find(row => {
          const st = row.student;
          return st &&
            (st.name || '').trim().toLowerCase() === cleanName.toLowerCase() &&
            String(st.date_of_birth || '').slice(0, 10) === String(childData.dateOfBirth).slice(0, 10);
        });
        if (duplicate) {
          throw new Error(`A profile for "${cleanName}" with that date of birth already exists (${duplicate.student.student_code}).`);
        }
      }
    }

    let classId = null;
    let schoolId = childData.schoolId ? Number(childData.schoolId) : null;
    let resolvedClass = null;

    if (childData.classCode && childData.classCode.trim()) {
      const normalizedCode = childData.classCode.trim().toUpperCase();
      const { data: cls, error: clsErr } = await supabase
        .from('classes')
        .select('id, class_name, section, class_code, school_id, school:schools(id, name), teacher:teacher_id(id, name, email)')
        .eq('class_code', normalizedCode)
        .maybeSingle();

      if (clsErr) throw clsErr;
      if (!cls) {
        throw new Error(`Classroom code "${normalizedCode}" was not found. Please check with the teacher or connect later.`);
      }
      classId = cls.id;
      resolvedClass = cls;
      if (cls.school_id) schoolId = cls.school_id;
    }

    const studentCode = 'STU-' + Math.floor(100000 + Math.random() * 900000);
    const parsedWeight = parseFloat(childData.weightKg);
    const hasWeight = !isNaN(parsedWeight) && parsedWeight > 0;
    const parsedHeight = parseFloat(childData.heightCm);
    const hasHeight = !isNaN(parsedHeight) && parsedHeight > 0;

    const calories = hasWeight ? Math.round(parsedWeight * 48) : null;
    const protein = hasWeight ? Math.round(parsedWeight * 1.1) : null;
    const carbs = calories !== null ? Math.round((calories * 0.55) / 4) : null;
    const fat = calories !== null ? Math.round((calories * 0.25) / 9) : null;
    const fiber = calories !== null ? Math.round(calories / 90) : null;

    const lunchCal = calories !== null ? Math.round(calories * 0.35) : null;
    const lunchProt = protein !== null ? Math.round(protein * 0.35) : null;
    const lunchCarbs = carbs !== null ? Math.round(carbs * 0.35) : null;
    const lunchFat = fat !== null ? Math.round(fat * 0.35) : null;
    const lunchFiber = fiber !== null ? Math.round(fiber * 0.35) : null;

    const studentPayload = {
      name: (childData.name || '').trim(),
      student_code: studentCode,
      gender: childData.gender || null,
      date_of_birth: childData.dateOfBirth || null,
      blood_group: childData.bloodGroup ? childData.bloodGroup.trim().toUpperCase() : null,
      height_cm: hasHeight ? parsedHeight : null,
      weight_kg: hasWeight ? parsedWeight : null,
      roll_number: childData.rollNumber || null,
      school_id: schoolId,
      class_id: classId,
      box_length: null,
      box_width: null,
      box_depth: null,
      box_volume: null,
      box_shape: null,
      box_compartments: null,
      daily_calories: calories,
      daily_protein: protein,
      daily_carbs: carbs,
      daily_fat: fat,
      daily_fiber: fiber,
      lunch_calories: lunchCal,
      lunch_protein: lunchProt,
      lunch_carbs: lunchCarbs,
      lunch_fat: lunchFat,
      lunch_fiber: lunchFiber,
      is_active: true
    };

    const { data: newStudent, error: sErr } = await supabase
      .from('students')
      .insert([studentPayload])
      .select()
      .single();

    if (sErr) throw sErr;
    createdStudentId = newStudent.id;

    // Insert parent_student link and verify BOTH succeed (rollback student if link fails)
    const { data: linkRow, error: linkErr } = await supabase
      .from('parent_student')
      .insert([{
        parent_id: parentId,
        student_id: newStudent.id,
        relationship: cleanRelationship,
        is_primary: true
      }])
      .select()
      .single();

    if (linkErr || !linkRow) {
      // Compensating rollback so no orphaned student record remains
      await supabase.from('students').delete().eq('id', newStudent.id);
      createdStudentId = null;
      throw new Error(linkErr?.message || 'Failed to link child profile to your parent account. Please try again.');
    }

    const classNameFormatted = resolvedClass?.class_name
      ? (resolvedClass.section ? `${resolvedClass.class_name} - ${resolvedClass.section}` : resolvedClass.class_name)
      : null;

    return {
      id: newStudent.id,
      studentId: newStudent.id,
      name: newStudent.name,
      studentCode: newStudent.student_code,
      gender: newStudent.gender,
      dateOfBirth: newStudent.date_of_birth,
      bloodGroup: newStudent.blood_group,
      heightCm: newStudent.height_cm,
      weightKg: newStudent.weight_kg,
      rollNumber: newStudent.roll_number,
      className: classNameFormatted,
      classCode: resolvedClass?.class_code || null,
      classId: newStudent.class_id,
      schoolId: newStudent.school_id,
      schoolName: resolvedClass?.school?.name || null,
      teacherId: resolvedClass?.teacher?.id || null,
      teacherEmail: resolvedClass?.teacher?.email || '',
      studentClass: resolvedClass ? {
        id: resolvedClass.id,
        className: resolvedClass.class_name,
        classCode: resolvedClass.class_code,
        section: resolvedClass.section,
        teacherName: resolvedClass.teacher?.name || null
      } : null,
      teacherName: resolvedClass?.teacher?.name || null,
      relationship: childData.relationship || null,
      dailyTarget: {
        calories: newStudent.daily_calories,
        protein: newStudent.daily_protein,
        carbs: newStudent.daily_carbs,
        fat: newStudent.daily_fat,
        fiber: newStudent.daily_fiber
      },
      lunchTarget: {
        calories: newStudent.lunch_calories,
        protein: newStudent.lunch_protein,
        carbs: newStudent.lunch_carbs,
        fat: newStudent.lunch_fat,
        fiber: newStudent.lunch_fiber
      }
    };
  } catch (err) {
    console.error('Supabase add child error:', err);
    throw err;
  }
}

/**
 * Update Child Profile
 */
export async function supabaseUpdateChild(childId, childData) {
  try {
    const updateObj = {};
    if (childData.name) updateObj.name = childData.name.trim();
    if (childData.gender) updateObj.gender = childData.gender;
    if (childData.dateOfBirth) updateObj.date_of_birth = childData.dateOfBirth;
    if (childData.bloodGroup) updateObj.blood_group = childData.bloodGroup;
    if (childData.heightCm) updateObj.height_cm = parseFloat(childData.heightCm);
    if (childData.weightKg) updateObj.weight_kg = parseFloat(childData.weightKg);
    if (childData.rollNumber) updateObj.roll_number = childData.rollNumber;
    if (childData.boxLength) updateObj.box_length = parseFloat(childData.boxLength);
    if (childData.boxWidth) updateObj.box_width = parseFloat(childData.boxWidth);
    if (childData.boxDepth) updateObj.box_depth = parseFloat(childData.boxDepth);
    if (childData.boxVolume) updateObj.box_volume = parseFloat(childData.boxVolume);

    const { data, error } = await supabase
      .from('students')
      .update(updateObj)
      .eq('id', childId)
      .select()
      .single();

    if (error) throw error;
    return {
      ...data,
      allergies: childData.allergies !== undefined ? childData.allergies : ''
    };
  } catch (err) {
    console.error('Supabase update child error:', err);
    throw err;
  }
}

/**
 * Delete / Unlink Child
 */
export async function supabaseDeleteChild(childId, parentId) {
  try {
    const { error } = await supabase
      .from('parent_student')
      .delete()
      .eq('parent_id', parentId)
      .eq('student_id', childId);

    if (error) throw error;
    return { success: true };
  } catch (err) {
    console.error('Supabase delete child error:', err);
    throw err;
  }
}

/**
 * Link Child to Class by Class Code
 */
export async function supabaseLinkClassCode(studentId, classCode) {
  try {
    const rawCode = (classCode || '').trim().toUpperCase();
    if (!rawCode) {
      throw new Error('Please enter a classroom code.');
    }

    const { data: cls, error: clsErr } = await supabase
      .from('classes')
      .select('id, class_name, section, class_code, school_id, school:schools(id, name), teacher:teacher_id(id, name, email)')
      .eq('class_code', rawCode)
      .maybeSingle();

    if (clsErr || !cls) {
      throw new Error(`Classroom code "${rawCode}" was not found. Please check with the teacher.`);
    }

    const updateFields = { class_id: cls.id };
    if (cls.school_id) updateFields.school_id = cls.school_id;

    const { data: updatedStudent, error } = await supabase
      .from('students')
      .update(updateFields)
      .eq('id', studentId)
      .select()
      .single();

    if (error) throw error;
    const formattedName = cls.section ? `${cls.class_name} - ${cls.section}` : cls.class_name;
    return {
      ...updatedStudent,
      className: formattedName,
      classCode: cls.class_code,
      schoolId: cls.school_id || updatedStudent.school_id || null,
      schoolName: cls.school?.name || null,
      teacherId: cls.teacher?.id || null,
      teacherName: cls.teacher?.name || null,
      studentClass: {
        id: cls.id,
        className: cls.class_name,
        classCode: cls.class_code,
        section: cls.section,
        teacherName: cls.teacher?.name || null
      }
    };
  } catch (err) {
    console.error('Supabase link class error:', err);
    throw err;
  }
}

/**
 * Fetch Lunchbox Presets for Student
 */
export async function supabaseGetPresetsForStudent(studentId) {
  try {
    const { data, error } = await supabase
      .from('lunchbox_presets')
      .select('*')
      .eq('student_id', studentId)
      .order('is_default', { ascending: false });

    if (error) throw error;
    return (data || []).map(p => ({
      id: p.id,
      presetName: p.preset_name,
      studentId: p.student_id,
      lengthCm: p.length_cm,
      widthCm: p.width_cm,
      heightCm: p.height_cm,
      depthCm: p.height_cm,
      notes: p.notes,
      isDefault: p.is_default,
      brand: p.notes || 'Custom Box',
      capacityMl: Math.round(p.length_cm * p.width_cm * p.height_cm * 0.85),
      compartments: 3
    }));
  } catch (err) {
    console.error('Supabase fetch presets error:', err);
    return [];
  }
}

/**
 * Save / Create Lunchbox Preset
 */
export async function supabaseSavePreset(preset) {
  try {
    const isDefault = Boolean(preset.isDefault);
    if (isDefault) {
      await supabase
        .from('lunchbox_presets')
        .update({ is_default: false })
        .eq('student_id', preset.studentId);
    }

    const payload = {
      student_id: preset.studentId,
      preset_name: preset.presetName || 'Custom Lunchbox',
      length_cm: parseFloat(preset.lengthCm) || 20,
      width_cm: parseFloat(preset.widthCm) || 15,
      height_cm: parseFloat(preset.heightCm || preset.depthCm) || 5,
      notes: preset.notes || preset.brand || null,
      is_default: isDefault
    };

    const { data, error } = await supabase
      .from('lunchbox_presets')
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    return {
      id: data.id,
      presetName: data.preset_name,
      studentId: data.student_id,
      lengthCm: data.length_cm,
      widthCm: data.width_cm,
      heightCm: data.height_cm,
      depthCm: data.height_cm,
      notes: data.notes,
      isDefault: data.is_default,
      brand: data.notes || 'Custom Box',
      capacityMl: Math.round(data.length_cm * data.width_cm * data.height_cm * 0.85),
      compartments: 3
    };
  } catch (err) {
    console.error('Supabase save preset error:', err);
    throw err;
  }
}

/**
 * Update Existing Lunchbox Preset
 */
export async function supabaseUpdatePreset(presetId, presetData) {
  try {
    const isDefault = Boolean(presetData.isDefault);
    if (isDefault && presetData.studentId) {
      await supabase
        .from('lunchbox_presets')
        .update({ is_default: false })
        .eq('student_id', presetData.studentId);
    }

    const payload = {};
    if (presetData.presetName !== undefined) payload.preset_name = presetData.presetName;
    if (presetData.lengthCm !== undefined) payload.length_cm = parseFloat(presetData.lengthCm) || 20;
    if (presetData.widthCm !== undefined) payload.width_cm = parseFloat(presetData.widthCm) || 15;
    if (presetData.heightCm !== undefined || presetData.depthCm !== undefined) {
      payload.height_cm = parseFloat(presetData.heightCm || presetData.depthCm) || 5;
    }
    if (presetData.notes !== undefined) payload.notes = presetData.notes || null;
    if (presetData.isDefault !== undefined) payload.is_default = isDefault;

    const { data, error } = await supabase
      .from('lunchbox_presets')
      .update(payload)
      .eq('id', presetId)
      .select()
      .single();

    if (error) throw error;
    return {
      id: data.id,
      presetName: data.preset_name,
      studentId: data.student_id,
      lengthCm: data.length_cm,
      widthCm: data.width_cm,
      heightCm: data.height_cm,
      depthCm: data.height_cm,
      notes: data.notes,
      isDefault: data.is_default,
      brand: data.notes || 'Custom Box',
      capacityMl: Math.round(data.length_cm * data.width_cm * data.height_cm * 0.85),
      volumeCm3: Math.round(data.length_cm * data.width_cm * data.height_cm),
      compartments: 3
    };
  } catch (err) {
    console.error('Supabase update preset error:', err);
    throw err;
  }
}

/**
 * Delete Lunchbox Preset
 */
export async function supabaseDeletePreset(presetId) {
  try {
    const { error } = await supabase
      .from('lunchbox_presets')
      .delete()
      .eq('id', presetId);

    if (error) throw error;
    return { success: true };
  } catch (err) {
    console.error('Supabase delete preset error:', err);
    throw err;
  }
}

/**
 * Set Default Lunchbox Preset
 */
export async function supabaseSetDefaultPreset(presetId, studentId) {
  try {
    await supabase
      .from('lunchbox_presets')
      .update({ is_default: false })
      .eq('student_id', studentId);

    const { data, error } = await supabase
      .from('lunchbox_presets')
      .update({ is_default: true })
      .eq('id', presetId)
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    console.error('Supabase set default preset error:', err);
    throw err;
  }
}

/**
 * Fetch Meals for Student
 */
export async function supabaseGetMealsForStudent(studentId) {
  try {
    const { data, error } = await supabase
      .from('meals')
      .select(`
        *,
        meal_food_items (*),
        nutrition_scores (*)
      `)
      .eq('student_id', studentId)
      .order('meal_date', { ascending: false });

    if (error) throw error;

    return (data || []).map(m => {
      const items = (m.meal_food_items || []).map(it => ({
        id: it.id,
        foodName: it.food_name,
        quantity: it.quantity,
        calories: it.calories,
        proteinG: it.protein_g,
        carbsG: it.carbs_g,
        fatG: it.fat_g,
        fiberG: it.fiber_g,
        consumptionPercentage: it.consumption_percentage,
        consumedCalories: it.consumed_calories,
        consumedProteinG: it.consumed_protein_g,
        consumedCarbsG: it.consumed_carbs_g,
        consumedFatG: it.consumed_fat_g,
        consumedFiberG: it.consumed_fiber_g,
        leftoverPercentage: it.leftover_percentage || (it.consumption_percentage !== null && it.consumption_percentage !== undefined ? (100 - it.consumption_percentage) : 0)
      }));

      const isPendingMeal = m.status === 'PRE_MEAL_UPLOADED' || m.status === 'PENDING_LEFTOVER_ANALYSIS';
      let overallCons = null;
      if (!isPendingMeal && items.length > 0) {
        const valid = items.filter(it => it.consumptionPercentage !== null && it.consumptionPercentage !== undefined);
        if (valid.length > 0) {
          overallCons = Math.round(valid.reduce((acc, it) => acc + Number(it.consumptionPercentage), 0) / valid.length);
        }
      }
      if (!isPendingMeal && overallCons === null) {
        if (m.status === 'FULLY_CONSUMED') overallCons = 100;
        else if (m.status === 'PARTIALLY_CONSUMED') overallCons = 50;
        else if (m.status === 'UNTOUCHED' || m.status === 'MISSED') overallCons = 0;
      }

      const scoreObj = (m.nutrition_scores && m.nutrition_scores[0]) || {};

      return {
        id: m.id,
        studentId: m.student_id,
        mealDate: m.meal_date,
        status: m.status,
        overallConsumptionPercentage: overallCons,
        preMealImageUrl: m.pre_meal_image_url,
        postMealImageUrl: m.post_meal_image_url,
        boxLength: m.box_length,
        boxWidth: m.box_width,
        boxHeight: m.box_height,
        lunchboxPresetId: m.lunchbox_preset_id,
        lunchboxPresetName: m.lunchbox_preset_name,
        foodItems: items,
        nutritionScores: m.nutrition_scores || [],
        nutritionScore: scoreObj.score || 0,
        classification: scoreObj.classification || 'GOOD',
        totalConsumedCalories: scoreObj.total_consumed_calories || (items.reduce((sum, it) => sum + (it.consumedCalories || 0), 0) || 0),
        totalConsumedProteinG: scoreObj.total_consumed_protein_g || (items.reduce((sum, it) => sum + (it.consumedProteinG || 0), 0) || 0),
        totalConsumedCarbsG: scoreObj.total_consumed_carbs_g || (items.reduce((sum, it) => sum + (it.consumedCarbsG || 0), 0) || 0),
        totalConsumedFatG: scoreObj.total_consumed_fat_g || (items.reduce((sum, it) => sum + (it.consumedFatG || 0), 0) || 0),
        totalConsumedFiberG: scoreObj.total_consumed_fiber_g || (items.reduce((sum, it) => sum + (it.consumedFiberG || 0), 0) || 0),
        createdAt: m.created_at || null,
        created_at: m.created_at || null,
        uploadedAt: m.created_at || null,
        uploadedByParent: m.uploaded_by_parent || null,
        uploadedByTeacher: m.uploaded_by_teacher || null,
        teacherVerifiedAt: scoreObj.calculated_at || m.teacher_verified_at || null,
        teacher_verified_at: scoreObj.calculated_at || m.teacher_verified_at || null,
        verifiedAt: scoreObj.calculated_at || null
      };
    });
  } catch (err) {
    console.error('Supabase fetch meals error:', err);
    return [];
  }
}

/**
 * Save Meal (Pre-Meal or Leftover)
 */
export async function supabaseSaveMeal(mealData) {
  try {
    const studentId = mealData.studentId;
    const mealDate = mealData.mealDate || new Date().toISOString().split('T')[0];

    // Check if meal row already exists for student & date
    const { data: existingMeal } = await supabase
      .from('meals')
      .select('id')
      .eq('student_id', studentId)
      .eq('meal_date', mealDate)
      .maybeSingle();

    let mealRecord = null;
    if (existingMeal) {
      const updateObj = {};
      if (mealData.status) updateObj.status = mealData.status;
      if (mealData.postMealImageUrl) updateObj.post_meal_image_url = mealData.postMealImageUrl;
      if (mealData.preMealImageUrl) updateObj.pre_meal_image_url = mealData.preMealImageUrl;
      if (mealData.uploadedByParent) updateObj.uploaded_by_parent = mealData.uploadedByParent;
      if (mealData.uploadedByTeacher) updateObj.uploaded_by_teacher = mealData.uploadedByTeacher;
      if (mealData.boxLength) updateObj.box_length = mealData.boxLength;
      if (mealData.boxWidth) updateObj.box_width = mealData.boxWidth;
      if (mealData.boxHeight) updateObj.box_height = mealData.boxHeight;
      if (mealData.lunchboxPresetId) updateObj.lunchbox_preset_id = mealData.lunchboxPresetId;
      if (mealData.lunchboxPresetName) updateObj.lunchbox_preset_name = mealData.lunchboxPresetName;

      const { data, error } = await supabase
        .from('meals')
        .update(updateObj)
        .eq('id', existingMeal.id)
        .select()
        .single();
      if (error) throw error;
      mealRecord = data;
    } else {
      const insertObj = {
        student_id: studentId,
        meal_date: mealDate,
        status: mealData.status || 'PRE_MEAL_UPLOADED',
        pre_meal_image_url: mealData.preMealImageUrl || null,
        post_meal_image_url: mealData.postMealImageUrl || null,
        uploaded_by_parent: mealData.uploadedByParent || null,
        uploaded_by_teacher: mealData.uploadedByTeacher || null,
        box_length: mealData.boxLength || 20,
        box_width: mealData.boxWidth || 15,
        box_height: mealData.boxHeight || 6,
        lunchbox_preset_id: mealData.lunchboxPresetId || null,
        lunchbox_preset_name: mealData.lunchboxPresetName || null
      };

      const { data, error } = await supabase
        .from('meals')
        .insert([insertObj])
        .select()
        .single();
      if (error) throw error;
      mealRecord = data;
    }

    // Insert or update food items if provided
    if (Array.isArray(mealData.foodItems) && mealData.foodItems.length > 0) {
      await supabase.from('meal_food_items').delete().eq('meal_id', mealRecord.id);

      const itemsToInsert = mealData.foodItems.map(item => ({
        meal_id: mealRecord.id,
        food_name: item.foodName || 'Home-packed meal',
        quantity: item.quantity || '1 portion',
        calories: parseFloat(item.calories) || 300,
        protein_g: parseFloat(item.proteinG) || 10,
        carbs_g: parseFloat(item.carbsG) || 40,
        fat_g: parseFloat(item.fatG) || 8,
        fiber_g: parseFloat(item.fiberG) || 4,
        consumption_percentage: item.consumptionPercentage !== undefined ? parseFloat(item.consumptionPercentage) : 0,
        cooking_note: item.cookingNote || null,
        source: item.source || 'AI_DETECTED'
      }));

      const { error: itemsErr } = await supabase.from('meal_food_items').insert(itemsToInsert);
      if (itemsErr) console.warn("Supabase meal_food_items insert error:", itemsErr);
    }

    return mealRecord;
  } catch (err) {
    console.error('Supabase save meal error:', err);
    throw err;
  }
}

/**
 * Save Post-Meal Clearance / Leftover evaluation
 */
export async function supabaseSavePostMeal(postMealData) {
  try {
    const mealId = postMealData.mealId;
    const consPct = (postMealData.overallConsumptionPercentage !== null && postMealData.overallConsumptionPercentage !== undefined)
      ? parseFloat(postMealData.overallConsumptionPercentage)
      : 0;
    const status = consPct >= 90 ? 'FULLY_CONSUMED' : 'PARTIALLY_CONSUMED';
    const verifiedIso = postMealData.teacherVerifiedAt || new Date().toISOString();

    // Update meal status and post meal photo
    const updatePayload = {
      status: status
    };
    if (postMealData.postMealImageUrl) {
      updatePayload.post_meal_image_url = postMealData.postMealImageUrl;
    }
    if (postMealData.teacherId) {
      updatePayload.uploaded_by_teacher = postMealData.teacherId;
    }

    const { data: updatedMeal, error: mErr } = await supabase
      .from('meals')
      .update(updatePayload)
      .eq('id', mealId)
      .select('*, student:students (*)')
      .single();
    if (mErr) throw mErr;

    // Fetch existing food items for this meal to calculate consumed macros
    const { data: foodItems } = await supabase
      .from('meal_food_items')
      .select('*')
      .eq('meal_id', mealId);

    let totalConsCal = 0;
    let totalConsProt = 0;
    let totalConsCarb = 0;
    let totalConsFat = 0;
    let totalConsFib = 0;

    if (foodItems && foodItems.length > 0) {
      for (const item of foodItems) {
        let itemCons = consPct;
        if (Array.isArray(postMealData.foodItems)) {
          const specific = postMealData.foodItems.find(fi => fi.id === item.id || fi.foodName === item.food_name);
          if (specific && specific.consumptionPercentage !== undefined && specific.consumptionPercentage !== null) {
            itemCons = parseFloat(specific.consumptionPercentage);
          }
        }
        const ratio = itemCons / 100;
        const cCal = parseFloat(((item.calories || 0) * ratio).toFixed(2));
        const cProt = parseFloat(((item.protein_g || 0) * ratio).toFixed(2));
        const cCarb = parseFloat(((item.carbs_g || 0) * ratio).toFixed(2));
        const cFat = parseFloat(((item.fat_g || 0) * ratio).toFixed(2));
        const cFib = parseFloat(((item.fiber_g || 0) * ratio).toFixed(2));

        totalConsCal += cCal;
        totalConsProt += cProt;
        totalConsCarb += cCarb;
        totalConsFat += cFat;
        totalConsFib += cFib;

        await supabase
          .from('meal_food_items')
          .update({
            consumption_percentage: itemCons,
            consumed_calories: cCal,
            consumed_protein_g: cProt,
            consumed_carbs_g: cCarb,
            consumed_fat_g: cFat,
            consumed_fiber_g: cFib
          })
          .eq('id', item.id);
      }
    }

    // Insert or update nutrition score
    const student = updatedMeal?.student || {};
    const calTarget = student.lunch_calories || 500;
    const protTarget = student.lunch_protein || 20;
    const score = Math.min(100, Math.round((Math.min(1, totalConsProt / Math.max(1, protTarget)) * 50) + (Math.min(1, totalConsCal / Math.max(1, calTarget)) * 50)));
    const classification = score >= 80 ? 'BALANCED' : (score >= 60 ? 'ACCEPTABLE' : 'NEEDS_IMPROVEMENT');

    await supabase
      .from('nutrition_scores')
      .delete()
      .eq('meal_id', mealId);

    await supabase
      .from('nutrition_scores')
      .insert([{
        meal_id: mealId,
        student_id: updatedMeal.student_id,
        score: score,
        classification: classification,
        lunch_calorie_target: calTarget,
        lunch_protein_target: protTarget,
        total_consumed_calories: totalConsCal,
        total_consumed_protein_g: totalConsProt,
        total_consumed_carbs_g: totalConsCarb,
        total_consumed_fat_g: totalConsFat,
        total_consumed_fiber_g: totalConsFib,
        calculated_at: verifiedIso
      }]);

    return {
      mealId: mealId,
      status: status,
      overallConsumptionPercentage: consPct,
      nutritionScore: score,
      teacherVerifiedAt: verifiedIso,
      teacher_verified_at: verifiedIso,
      calculated_at: verifiedIso
    };
  } catch(err) {
    console.error('Supabase save post meal error:', err);
    throw err;
  }
}

/**
 * Fetch Teacher Classes & Students
 */
export async function supabaseGetTeacherClasses(teacherId) {
  try {
    const { data: classes, error } = await supabase
      .from('classes')
      .select(`
        id,
        class_name,
        section,
        class_code,
        school:schools (id, name),
        students (
          id,
          name,
          student_code,
          gender,
          roll_number,
          date_of_birth,
          blood_group,
          daily_calories,
          daily_protein,
          lunch_calories,
          lunch_protein
        )
      `)
      .eq('teacher_id', teacherId);

    if (error) throw error;

    return (classes || []).map(c => ({
      id: c.id,
      name: `${c.class_name} - ${c.section}`,
      className: c.class_name,
      grade: c.class_name,
      section: c.section,
      joinCode: c.class_code,
      classCode: c.class_code,
      schoolName: c.school?.name || null,
      students: (c.students || []).map(s => ({
        id: s.id,
        studentId: s.id,
        name: s.name,
        studentCode: s.student_code,
        gender: s.gender,
        rollNumber: s.roll_number,
        dateOfBirth: s.date_of_birth,
        bloodGroup: s.blood_group,
        dailyTarget: {
          calories: s.daily_calories || 1500,
          protein: s.daily_protein || 45
        },
        lunchTarget: {
          calories: s.lunch_calories || 500,
          protein: s.lunch_protein || 18
        }
      }))
    }));
  } catch (err) {
    console.error('Supabase get teacher classes error:', err);
    return [];
  }
}

/**
 * Create Classroom for Teacher (Onboarding Wizard)
 */
export async function supabaseCreateTeacherClass(teacherId, classData) {
  try {
    const rawGrade = (classData.grade || classData.className || '').trim();
    const rawSection = (classData.section || '').trim().toUpperCase();
    if (!rawGrade || !rawSection) {
      throw new Error('Grade and section are required to create a classroom.');
    }

    // Dynamic academic year fallback (no hardcoded 2025-2026)
    const now = new Date();
    const y = now.getFullYear();
    const defaultYear = now.getMonth() >= 3 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
    const academicYear = (classData.academicYear || defaultYear).trim();

    // Resolve school by explicit schoolId OR live lookup/insert of entered schoolName (never silently default to schoolId=1)
    let schoolId = classData.schoolId ? Number(classData.schoolId) : null;
    const enteredSchoolName = (classData.schoolName || '').trim();
    if (!schoolId && enteredSchoolName) {
      const { data: existingSchool, error: findSchoolErr } = await supabase
        .from('schools')
        .select('id, name')
        .ilike('name', enteredSchoolName)
        .maybeSingle();
      if (findSchoolErr) throw findSchoolErr;

      if (existingSchool) {
        schoolId = existingSchool.id;
      } else {
        const { data: createdSchool, error: createSchoolErr } = await supabase
          .from('schools')
          .insert([{ name: enteredSchoolName }])
          .select('id, name')
          .single();
        if (createSchoolErr) throw createSchoolErr;
        schoolId = createdSchool.id;
      }
    }

    // Generate readable, unique class code like CLS-5A-4821
    const cleanNum = rawGrade.replace(/\D/g, '') || rawGrade.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'C';
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const generatedCode = `CLS-${cleanNum}${rawSection}-${randomSuffix}`;

    const payload = {
      class_name: rawGrade,
      section: rawSection,
      class_code: generatedCode,
      academic_year: academicYear,
      school_id: schoolId,
      teacher_id: teacherId,
      is_active: true
    };

    const { data: newClass, error } = await supabase
      .from('classes')
      .insert([payload])
      .select('*, school:schools(id, name)')
      .single();

    if (error) throw error;

    return {
      id: newClass.id,
      name: `${newClass.class_name} - ${newClass.section}`,
      className: newClass.class_name,
      grade: newClass.class_name,
      section: newClass.section,
      joinCode: newClass.class_code,
      classCode: newClass.class_code,
      schoolName: newClass.school?.name || null,
      students: []
    };
  } catch (err) {
    console.error('Supabase create teacher class error:', err);
    throw err;
  }
}

/**
 * Fetch All Users for Admin
 */
export async function supabaseGetUsers() {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .order('id', { ascending: true });

    if (error) throw error;
    return (data || []).map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.is_active ? 'Active' : 'Inactive',
      details: u.role === 'ADMIN' ? 'System Administrator' : (u.role === 'TEACHER' ? 'Class Teacher' : 'Parent Account')
    }));
  } catch (err) {
    console.error('Supabase fetch users error:', err);
    return [];
  }
}

/**
 * Delete / Remove User from Supabase
 */
export async function supabaseDeleteUser(userId) {
  try {
    const uid = parseInt(userId);
    // 1. Remove parent-student associations
    await supabase.from('parent_student').delete().eq('parent_id', uid);
    // 2. Unlink teacher from any classes
    await supabase.from('classes').update({ teacher_id: null }).eq('teacher_id', uid);
    // 3. Remove user messages
    await supabase.from('messages').delete().or(`sender_id.eq.${uid},receiver_id.eq.${uid}`);
    // 4. Delete user record permanently
    const { data, error } = await supabase.from('users').delete().eq('id', uid).select();
    if (error) throw error;
    return { success: true, data };
  } catch (err) {
    console.error('Supabase delete user error:', err);
    throw err;
  }
}

/**
 * Update User in Supabase
 */
export async function supabaseUpdateUser(userId, payload) {
  try {
    const uid = parseInt(userId);
    const updateObj = {};
    if (payload.name !== undefined) updateObj.name = payload.name.trim();
    if (payload.email !== undefined) updateObj.email = payload.email.trim().toLowerCase();
    if (payload.role !== undefined) updateObj.role = payload.role.toUpperCase();
    if (payload.status !== undefined) updateObj.is_active = (payload.status === 'Active' || payload.status === true);
    if (payload.mobileNumber !== undefined) updateObj.mobile_number = payload.mobileNumber;
    if (payload.address !== undefined) updateObj.address = payload.address;

    const { data, error } = await supabase
      .from('users')
      .update(updateObj)
      .eq('id', uid)
      .select()
      .single();

    if (error) throw error;
    return {
      success: true,
      user: {
        id: data.id,
        name: data.name,
        email: data.email,
        role: data.role,
        status: data.is_active ? 'Active' : 'Inactive',
        details: data.role === 'ADMIN' ? 'System Administrator' : (data.role === 'TEACHER' ? 'Class Teacher' : 'Parent Account')
      }
    };
  } catch (err) {
    console.error('Supabase update user error:', err);
    throw err;
  }
}

/**
 * Fetch Holidays
 */
export async function supabaseGetHolidays() {
  try {
    const { data, error } = await supabase
      .from('holidays')
      .select('*')
      .order('start_date', { ascending: true });

    if (error) throw error;
    return (data || []).map(h => ({
      id: h.id,
      name: h.name,
      startDate: h.start_date,
      endDate: h.end_date || h.start_date,
      date: h.start_date,
      duration: h.duration || '1 Day',
      status: h.status || 'Active Paused'
    }));
  } catch (err) {
    console.error('Supabase fetch holidays error:', err);
    return [];
  }
}

/**
 * Save Holiday to Supabase
 */
export async function supabaseSaveHoliday(holidayData) {
  try {
    const payload = {
      name: holidayData.name.trim(),
      start_date: holidayData.startDate || holidayData.date,
      end_date: holidayData.endDate || holidayData.startDate || holidayData.date,
      duration: holidayData.duration || '1 Day',
      status: holidayData.status || 'Active Paused'
    };

    const { data, error } = await supabase
      .from('holidays')
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    return {
      id: data.id,
      name: data.name,
      startDate: data.start_date,
      endDate: data.end_date,
      date: data.start_date,
      duration: data.duration,
      status: data.status
    };
  } catch (err) {
    console.error('Supabase save holiday error:', err);
    throw err;
  }
}

/**
 * Delete Holiday from Supabase
 */
export async function supabaseDeleteHoliday(holidayId) {
  try {
    const { error } = await supabase
      .from('holidays')
      .delete()
      .eq('id', parseInt(holidayId));

    if (error) throw error;
    return { success: true };
  } catch (err) {
    console.error('Supabase delete holiday error:', err);
    throw err;
  }
}

/**
 * Messaging: Fetch Conversation
 */
export async function supabaseGetMessages(userId1, userId2) {
  try {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`and(sender_id.eq.${userId1},receiver_id.eq.${userId2}),and(sender_id.eq.${userId2},receiver_id.eq.${userId1})`)
      .order('sent_at', { ascending: true });

    if (error) throw error;
    return (data || []).map(m => ({
      id: m.id,
      senderId: m.sender_id,
      receiverId: m.receiver_id,
      messageText: m.message_text,
      sentAt: m.sent_at
    }));
  } catch (err) {
    console.error('Supabase get messages error:', err);
    return [];
  }
}

/**
 * Messaging: Send Message
 */
export async function supabaseSendMessage(senderId, receiverId, messageText) {
  try {
    const { data, error } = await supabase
      .from('messages')
      .insert([
        {
          sender_id: senderId,
          receiver_id: receiverId,
          message_text: messageText
        }
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch (err) {
    console.error('Supabase send message error:', err);
    throw err;
  }
}

/**
 * Messaging: Fetch All Messages for User
 */
export async function supabaseGetAllUserMessages(userId) {
  try {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order('sent_at', { ascending: true });

    if (error) throw error;
    return (data || []).map(m => ({
      id: m.id,
      senderId: m.sender_id,
      receiverId: m.receiver_id,
      messageText: m.message_text,
      sentAt: m.sent_at,
      isRead: true
    }));
  } catch (err) {
    console.error('Supabase get all messages error:', err);
    return [];
  }
}

/**
 * Fetch Students in Class with Parent Info
 */
export async function supabaseGetStudentsByClassCode(classCode) {
  try {
    const rawCode = (classCode || '').trim().toUpperCase();
    if (!rawCode) return [];
    const { data: cls } = await supabase
      .from('classes')
      .select('id, class_name, section, class_code')
      .eq('class_code', rawCode)
      .maybeSingle();

    if (!cls) return [];

    const { data: stus, error } = await supabase
      .from('students')
      .select('id, name, student_code, roll_number, gender, date_of_birth, blood_group, height_cm, weight_kg, daily_calories, daily_protein, daily_carbs, daily_fat, daily_fiber, lunch_calories, lunch_protein, lunch_carbs, lunch_fat, lunch_fiber, parent_student(parent_id, user:users(id, name, email, mobile_number))')
      .eq('class_id', cls.id)
      .eq('is_active', true);

    if (error) throw error;

    return (stus || []).map(s => {
      const ps = s.parent_student?.[0] || {};
      const u = ps.user || {};
      return {
        id: s.id,
        name: s.name,
        studentCode: s.student_code,
        rollNumber: s.roll_number,
        gender: s.gender,
        dateOfBirth: s.date_of_birth,
        bloodGroup: s.blood_group,
        heightCm: s.height_cm,
        weightKg: s.weight_kg,
        dailyCalories: s.daily_calories,
        dailyProtein: s.daily_protein,
        dailyCarbs: s.daily_carbs,
        dailyFat: s.daily_fat,
        dailyFiber: s.daily_fiber,
        lunchCalories: s.lunch_calories,
        lunchProtein: s.lunch_protein,
        lunchCarbs: s.lunch_carbs,
        lunchFat: s.lunch_fat,
        lunchFiber: s.lunch_fiber,
        dailyTarget: {
          calories: s.daily_calories ?? null,
          protein: s.daily_protein ?? null,
          carbs: s.daily_carbs ?? null,
          fat: s.daily_fat ?? null,
          fiber: s.daily_fiber ?? null
        },
        lunchTarget: {
          calories: s.lunch_calories ?? null,
          protein: s.lunch_protein ?? null,
          carbs: s.lunch_carbs ?? null,
          fat: s.lunch_fat ?? null,
          fiber: s.lunch_fiber ?? null
        },
        parentId: ps.parent_id || null,
        parentName: u.name || (ps.parent_id ? `Parent of ${s.name}` : null),
        parentEmail: u.email || null,
        parentPhone: u.mobile_number || null,
        className: `${cls.class_name} - ${cls.section}`,
        classCode: cls.class_code
      };
    });
  } catch (err) {
    console.error('Supabase get students by class code error:', err);
    return [];
  }
}

/**
 * Get Eligible Students to link to class
 * (Students who are active and not currently enrolled in this class)
 */
export async function supabaseGetEligibleStudents(classCode, searchQuery = '') {
  try {
    const rawCode = (classCode || '').trim().toUpperCase();
    let cls = null;
    if (rawCode) {
      const { data } = await supabase
        .from('classes')
        .select('id, class_name, section, class_code')
        .eq('class_code', rawCode)
        .maybeSingle();
      cls = data;
    }

    const currentClassId = cls ? cls.id : null;

    let query = supabase
      .from('students')
      .select('id, name, student_code, roll_number, gender, date_of_birth, blood_group, class_id')
      .eq('is_active', true)
      .order('id', { ascending: false });

    const { data: allStudents, error } = await query;
    if (error) throw error;

    // Only include students who are linked to an active registered parent
    const { data: parentLinks } = await supabase
      .from('parent_student')
      .select('student_id');
    const linkedStudentIds = new Set((parentLinks || []).map(p => p.student_id));

    let eligible = (allStudents || []).filter(s => {
      if (!linkedStudentIds.has(s.id)) {
        return false;
      }
      if (currentClassId && s.class_id === currentClassId) {
        return false;
      }
      return true;
    }).map(s => ({
      id: s.id,
      name: s.name,
      studentCode: s.student_code || `STU-${s.id}`,
      rollNumber: s.roll_number || 'N/A',
      gender: s.gender || 'N/A',
      dateOfBirth: s.date_of_birth,
      bloodGroup: s.blood_group
    }));

    if (searchQuery && searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      eligible = eligible.filter(s =>
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.studentCode && s.studentCode.toLowerCase().includes(q)) ||
        (s.rollNumber && s.rollNumber.toLowerCase().includes(q))
      );
    }

    return eligible.slice(0, 30);
  } catch (err) {
    console.error('Supabase get eligible students error:', err);
    return [];
  }
}

/**
 * Unlink Student from Class (sets class_id = null)
 */
export async function supabaseUnlinkStudent(studentId) {
  try {
    const { data, error } = await supabase
      .from('students')
      .update({ class_id: null })
      .eq('id', studentId)
      .select()
      .single();

    if (error) throw error;
    return { success: true, student: data };
  } catch (err) {
    console.error('Supabase unlink student error:', err);
    throw err;
  }
}

/**
 * Fetch Nutrition Evaluation Reports for Student (Weekly/Monthly Dashboard Trends)
 */
export async function supabaseGetStudentNutritionReports(studentId) {
  try {
    const { data: scores, error } = await supabase
      .from('nutrition_scores')
      .select('*, meal:meals ( meal_date )')
      .eq('student_id', studentId)
      .order('calculated_at', { ascending: false });

    if (error) throw error;

    return (scores || []).map(r => ({
      id: r.id,
      mealId: r.meal_id,
      studentId: r.student_id,
      score: r.score,
      calculatedAt: r.calculated_at,
      mealDate: r.meal?.meal_date || (r.calculated_at ? r.calculated_at.split('T')[0] : null),
      classification: r.classification || 'GOOD',
      lunchCalorieTarget: r.lunch_calorie_target,
      lunchProteinTarget: r.lunch_protein_target,
      totalConsumedCalories: r.total_consumed_calories,
      totalConsumedProteinG: r.total_consumed_protein_g,
      totalConsumedCarbsG: r.total_consumed_carbs_g,
      totalConsumedFatG: r.total_consumed_fat_g,
      totalConsumedFiberG: r.total_consumed_fiber_g
    }));
  } catch (err) {
    console.error('Supabase get student reports error:', err);
    return [];
  }
}

/**
 * Fetch Meals for an Entire Classroom (for Teacher Reports & Action Center)
 */
export async function supabaseGetClassMeals(classCode) {
  try {
    const rawCode = (classCode || '').trim().toUpperCase();
    if (!rawCode) return [];
    const { data: cls } = await supabase
      .from('classes')
      .select('id')
      .eq('class_code', rawCode)
      .maybeSingle();

    if (!cls) return [];

    const { data: students } = await supabase
      .from('students')
      .select('id, name')
      .eq('class_id', cls.id)
      .eq('is_active', true);

    if (!students || students.length === 0) return [];

    const studentIds = students.map(s => s.id);
    const studentMap = {};
    students.forEach(s => studentMap[s.id] = s.name);

    const { data: meals, error } = await supabase
      .from('meals')
      .select('*, meal_food_items (*), nutrition_scores (*)')
      .in('student_id', studentIds)
      .order('meal_date', { ascending: false });

    if (error) throw error;

    return (meals || []).map(m => {
      const items = m.meal_food_items || [];
      const isPendingMeal = m.status === 'PRE_MEAL_UPLOADED' || m.status === 'PENDING_LEFTOVER_ANALYSIS';
      let overallCons = null;
      if (!isPendingMeal && items.length > 0) {
        const valid = items.filter(it => it.consumption_percentage !== null && it.consumption_percentage !== undefined);
        if (valid.length > 0) {
          overallCons = Math.round(valid.reduce((acc, it) => acc + Number(it.consumption_percentage), 0) / valid.length);
        }
      }
      if (!isPendingMeal && overallCons === null) {
        if (m.status === 'FULLY_CONSUMED') overallCons = 100;
        else if (m.status === 'PARTIALLY_CONSUMED') overallCons = 50;
      }

      const scoreObj = (m.nutrition_scores && m.nutrition_scores[0]) || {};

      return {
        id: m.id,
        studentId: m.student_id,
        studentName: studentMap[m.student_id] || 'Student',
        mealDate: m.meal_date,
        status: m.status,
        overallConsumptionPercentage: overallCons,
        preMealImageUrl: m.pre_meal_image_url,
        postMealImageUrl: m.post_meal_image_url,
        totalConsumedCalories: m.total_consumed_calories,
        totalConsumedProteinG: m.total_consumed_protein_g,
        packedCalories: m.packed_calories,
        createdAt: m.created_at || null,
        created_at: m.created_at || null,
        uploadedAt: m.created_at || null,
        uploadedByParent: m.uploaded_by_parent || null,
        uploadedByTeacher: m.uploaded_by_teacher || null,
        teacherVerifiedAt: scoreObj.calculated_at || m.teacher_verified_at || null,
        teacher_verified_at: scoreObj.calculated_at || m.teacher_verified_at || null,
        verifiedAt: scoreObj.calculated_at || null,
        foodItems: items.map(it => ({
          id: it.id,
          foodName: it.food_name,
          quantity: it.quantity,
          calories: it.calories,
          proteinG: it.protein_g,
          carbsG: it.carbs_g,
          fatG: it.fat_g,
          fiberG: it.fiber_g,
          consumptionPercentage: it.consumption_percentage,
          consumedCalories: it.consumed_calories,
          consumedProteinG: it.consumed_protein_g,
          consumedCarbsG: it.consumed_carbs_g,
          consumedFatG: it.consumed_fat_g,
          consumedFiberG: it.consumed_fiber_g
        }))
      };
    });
  } catch (err) {
    console.error('Supabase get class meals error:', err);
    return [];
  }
}

/**
 * Fetch Aggregated Teacher Classroom Nutrition Report (Weekly or Monthly)
 */
export async function supabaseGetTeacherClassReport(classCode, isWeekly) {
  try {
    const now = new Date();
    const endStr = now.toISOString().split('T')[0];
    const start = new Date(now);
    start.setDate(start.getDate() - (isWeekly ? 7 : 30));
    const startStr = start.toISOString().split('T')[0];

    const allClassMeals = await supabaseGetClassMeals(classCode);
    // Filter strictly to the requested date range so Weekly and Monthly reports are accurate & independent
    const classMeals = allClassMeals.filter(m => {
      if (!m.mealDate) return false;
      const dStr = String(m.mealDate).split('T')[0];
      return dStr >= startStr && dStr <= endStr;
    });
    const totalMeals = classMeals.length;

    let totalCal = 0, totalProt = 0, totalWaste = 0;
    let ratedCount = 0;
    const foodItemCounts = {};
    const attentionNotes = [];

    classMeals.forEach(m => {
      const cons = m.overallConsumptionPercentage !== null ? m.overallConsumptionPercentage : (m.status === 'FULLY_CONSUMED' ? 100 : null);
      if (cons !== null) {
        ratedCount++;
        totalWaste += (100 - cons);
        if (cons < 50) {
          attentionNotes.push(`${m.studentName}: Low intake recorded (${cons}% consumed)`);
        }
      } else if (m.status === 'PRE_MEAL_UPLOADED' || m.status === 'PENDING_LEFTOVER_ANALYSIS') {
        attentionNotes.push(`${m.studentName}: Meal review pending clearance`);
      }

      (m.foodItems || []).forEach(f => {
        totalCal += f.calories || 0;
        totalProt += f.proteinG || 0;
        if (f.foodName) {
          foodItemCounts[f.foodName] = (foodItemCounts[f.foodName] || 0) + 1;
        }
      });
    });

    const topFoods = Object.entries(foodItemCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(e => e[0]);

    const avgWaste = ratedCount > 0 ? Math.round(totalWaste / ratedCount) : 0;
    const avgCal = totalMeals > 0 ? Math.round(totalCal / totalMeals) : 0;
    const avgProt = totalMeals > 0 ? parseFloat((totalProt / totalMeals).toFixed(1)) : 0;

    return {
      classCode: classCode,
      timePeriod: `${startStr} to ${endStr}`,
      mealsInRange: classMeals,
      totalMealsLogged: totalMeals,
      averageCalories: avgCal,
      averageProtein: avgProt,
      averageCarbs: 58.0,
      averageFat: 14.0,
      averageLeftoverPercentage: avgWaste,
      topConsumedFoodItems: topFoods.length > 0 ? topFoods : ['Balanced Lunchbox Meal'],
      studentsNeedingAttentionNotes: attentionNotes
    };
  } catch (err) {
    console.error('Supabase get teacher class report error:', err);
    return {
      classCode: classCode,
      timePeriod: 'Recent Period',
      totalMealsLogged: 0,
      averageCalories: 0,
      averageProtein: 0,
      averageCarbs: 0,
      averageFat: 0,
      averageLeftoverPercentage: 0,
      topConsumedFoodItems: [],
      studentsNeedingAttentionNotes: []
    };
  }
}

/**
 * Fetch Single Meal Detail by ID (fixes "Meal details not available")
 */
export async function supabaseGetMealById(mealId) {
  try {
    if (!mealId) return null;
    const { data: m, error } = await supabase
      .from('meals')
      .select(`
        *,
        student:students (id, name, student_code, roll_number, lunch_calories, lunch_protein, lunch_carbs, lunch_fat, lunch_fiber),
        food_items:meal_food_items (*),
        nutrition_scores (*)
      `)
      .eq('id', mealId)
      .maybeSingle();
    if (error || !m) return null;

    const items = (m.food_items || []).map(i => ({
      id: i.id,
      foodName: i.food_name,
      quantity: i.quantity,
      calories: i.calories,
      proteinG: i.protein_g,
      carbsG: i.carbs_g,
      fatG: i.fat_g,
      fiberG: i.fiber_g,
      consumptionPercentage: i.consumption_percentage,
      consumedCalories: i.consumed_calories,
      consumedProteinG: i.consumed_protein_g,
      consumedCarbsG: i.consumed_carbs_g,
      consumedFatG: i.consumed_fat_g,
      consumedFiberG: i.consumed_fiber_g,
      cookingNote: i.cooking_note,
      source: i.source
    }));

    const scoreRow = Array.isArray(m.nutrition_scores) ? m.nutrition_scores[0] : m.nutrition_scores;
    const avgPct = items.length > 0
      ? Math.round(items.reduce((acc, i) => acc + (parseFloat(i.consumptionPercentage) || 0), 0) / items.length)
      : null;

    return {
      id: m.id,
      mealId: m.id,
      studentId: m.student_id,
      studentName: m.student?.name || null,
      studentCode: m.student?.student_code || null,
      mealDate: m.meal_date,
      status: m.status,
      preMealImageUrl: m.pre_meal_image_url,
      postMealImageUrl: m.post_meal_image_url,
      preMealPhotoUrl: m.pre_meal_image_url,
      postMealPhotoUrl: m.post_meal_image_url,
      photos: { preMeal: m.pre_meal_image_url, postMeal: m.post_meal_image_url },
      foodItems: items,
      overallConsumptionPercentage: avgPct,
      nutritionScore: scoreRow?.score ?? null,
      score: scoreRow?.score ?? null,
      classification: scoreRow?.classification ?? null,
      boxLength: m.box_length,
      boxWidth: m.box_width,
      boxHeight: m.box_height,
      lunchboxPresetName: m.lunchbox_preset_name
    };
  } catch (err) {
    console.error('Supabase fetch meal by id error:', err);
    return null;
  }
}

/**
 * Fetch Student AI Insights (for /api/reports/insights/{studentId})
 */
export async function supabaseGetStudentInsights(studentId) {
  try {
    const { data: student } = await supabase
      .from('students')
      .select('name, lunch_calories, lunch_protein, box_volume')
      .eq('id', studentId)
      .maybeSingle();

    const hasBox = student?.box_volume && Number(student.box_volume) > 0;
    const hasCal = student?.lunch_calories && Number(student.lunch_calories) > 0;
    const hasProt = student?.lunch_protein && Number(student.lunch_protein) > 0;
    const insights = [];
    if (hasCal || hasProt) {
      insights.push(
        `Lunch target: ${hasCal ? `${student.lunch_calories} kcal` : 'calories not set'}${hasProt ? ` and ${student.lunch_protein}g protein` : ''}.`
      );
    } else {
      insights.push('Add your child’s height and weight in Child Profiles to calculate personalized lunch targets.');
    }

    return {
      capacityRecommendation: hasBox
        ? `Saved lunchbox volume: ${Math.round(Number(student.box_volume))} ml.`
        : 'Add a lunchbox in My Lunchboxes for more accurate portion guidance.',
      compartmentRecommendation: hasBox
        ? 'Separate compartments help keep mains, fruits, and sides fresh until lunch.'
        : 'Tip: A 3-compartment container helps separate mains, fruits, and snacks.',
      nutritionalInsights: insights
    };
  } catch (err) {
    return null;
  }
}

