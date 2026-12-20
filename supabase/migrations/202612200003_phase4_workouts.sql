-- FitTrack AI Phase 4 workout seed.
-- Generated systematically from shared/exercises.json by
-- scripts/generate_exercise_seed.py. Do not hand-edit seeded values here;
-- update the shared JSON and regenerate so backend, frontend and database agree.
-- Demonstration media is planned (demonstration.type = 'planned',
-- media_url is null); written instructions and demo cues are the guidance.
-- Caution tags are educational prompts, not medical contraindication screening.

alter table public.exercises
  add column if not exists slug text,
  add column if not exists category text,
  add column if not exists primary_muscles text[] not null default '{}',
  add column if not exists movement_pattern text,
  add column if not exists locations text[] not null default '{}',
  add column if not exists impact_level text,
  add column if not exists older_adult_friendly boolean not null default false,
  add column if not exists instruction_steps text[] not null default '{}',
  add column if not exists form_cues text[] not null default '{}',
  add column if not exists common_mistake_list text[] not null default '{}',
  add column if not exists alternatives text[] not null default '{}',
  add column if not exists progressions text[] not null default '{}',
  add column if not exists regressions text[] not null default '{}',
  add column if not exists default_sets integer,
  add column if not exists default_reps text,
  add column if not exists default_duration_seconds integer,
  add column if not exists rest_seconds integer,
  add column if not exists caution_tags text[] not null default '{}',
  add column if not exists demonstration jsonb not null default '{}'::jsonb;

create unique index if not exists exercises_slug_unique_idx
  on public.exercises(slug) where slug is not null;
create index if not exists exercises_category_idx
  on public.exercises(category);
create index if not exists exercises_difficulty_idx
  on public.exercises(difficulty);
create index if not exists exercises_equipment_idx
  on public.exercises using gin(equipment);
create index if not exists exercises_primary_muscles_idx
  on public.exercises using gin(primary_muscles);
create index if not exists exercises_locations_idx
  on public.exercises using gin(locations);
create index if not exists exercises_caution_tags_idx
  on public.exercises using gin(caution_tags);
create index if not exists workout_plans_user_active_idx
  on public.workout_plans(user_id, is_active);

insert into public.exercises (
  slug, name, category, primary_muscle_group, primary_muscles, secondary_muscle_groups, movement_pattern, equipment, locations, difficulty, impact_level, older_adult_friendly, instructions, instruction_steps, form_cues, common_mistakes, common_mistake_list, alternatives, progressions, regressions, default_sets, default_reps, default_duration_seconds, rest_seconds, caution_tags, demonstration, media_url
) values
  ('wall_push_up', 'Wall push-up', 'push', 'chest', array['chest']::text[], array['shoulders', 'triceps']::text[], 'horizontal_push', array['bodyweight', 'wall']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand arm-length from a wall, hands at chest height.
2. Brace your core and keep wrists stacked over elbows.
3. Lower with control until you feel a gentle chest stretch.
4. Press away without shrugging your shoulders.', array['Stand arm-length from a wall, hands at chest height.', 'Brace your core and keep wrists stacked over elbows.', 'Lower with control until you feel a gentle chest stretch.', 'Press away without shrugging your shoulders.']::text[], array['Keep ribs down and glutes gently squeezed.', 'Move in a straight, controlled path.']::text[], '- Letting hips sag or pike excessively.
- Flaring elbows to 90 degrees.
- Bouncing or rushing reps.', array['Letting hips sag or pike excessively.', 'Flaring elbows to 90 degrees.', 'Bouncing or rushing reps.']::text[], array['dumbbell_floor_press', 'incline_push_up', 'knee_push_up']::text[], array['close_grip_push_up', 'dumbbell_bench_press']::text[], array[]::text[], 2, '8-15', null, 60, array['wrist']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and glutes gently squeezed.", "Move in a straight, controlled path."]}'::jsonb, null),
  ('incline_push_up', 'Incline push-up', 'push', 'chest', array['chest']::text[], array['shoulders', 'triceps', 'core']::text[], 'horizontal_push', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Place hands on a sturdy chair, bench or counter edge.
2. Brace your core and keep wrists stacked over elbows.
3. Lower with control until you feel a gentle chest stretch.
4. Press away without shrugging your shoulders.', array['Place hands on a sturdy chair, bench or counter edge.', 'Brace your core and keep wrists stacked over elbows.', 'Lower with control until you feel a gentle chest stretch.', 'Press away without shrugging your shoulders.']::text[], array['Keep ribs down and glutes gently squeezed.', 'Move in a straight, controlled path.']::text[], '- Letting hips sag or pike excessively.
- Flaring elbows to 90 degrees.
- Bouncing or rushing reps.', array['Letting hips sag or pike excessively.', 'Flaring elbows to 90 degrees.', 'Bouncing or rushing reps.']::text[], array['dumbbell_floor_press', 'knee_push_up', 'machine_chest_press']::text[], array['close_grip_push_up', 'dumbbell_bench_press']::text[], array[]::text[], 3, '8-15', null, 60, array['wrist', 'shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and glutes gently squeezed.", "Move in a straight, controlled path."]}'::jsonb, null),
  ('knee_push_up', 'Knee push-up', 'push', 'chest', array['chest']::text[], array['shoulders', 'triceps', 'core']::text[], 'horizontal_push', array['bodyweight', 'yoga_mat']::text[], array['home', 'gym']::text[], 'beginner', 'low', false, '1. Start in a plank with knees down and body in one line from head to knees.
2. Brace your core and keep wrists stacked over elbows.
3. Lower with control until you feel a gentle chest stretch.
4. Press away without shrugging your shoulders.', array['Start in a plank with knees down and body in one line from head to knees.', 'Brace your core and keep wrists stacked over elbows.', 'Lower with control until you feel a gentle chest stretch.', 'Press away without shrugging your shoulders.']::text[], array['Keep ribs down and glutes gently squeezed.', 'Move in a straight, controlled path.']::text[], '- Letting hips sag or pike excessively.
- Flaring elbows to 90 degrees.
- Bouncing or rushing reps.', array['Letting hips sag or pike excessively.', 'Flaring elbows to 90 degrees.', 'Bouncing or rushing reps.']::text[], array['dumbbell_floor_press', 'incline_push_up', 'machine_chest_press']::text[], array['close_grip_push_up', 'dumbbell_bench_press']::text[], array[]::text[], 3, '8-15', null, 60, array['wrist', 'shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and glutes gently squeezed.", "Move in a straight, controlled path."]}'::jsonb, null),
  ('push_up', 'Push-up', 'push', 'chest', array['chest']::text[], array['shoulders', 'triceps', 'core']::text[], 'horizontal_push', array['bodyweight']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Start in a high plank with hands under shoulders.
2. Brace your core and keep wrists stacked over elbows.
3. Lower with control until you feel a gentle chest stretch.
4. Press away without shrugging your shoulders.', array['Start in a high plank with hands under shoulders.', 'Brace your core and keep wrists stacked over elbows.', 'Lower with control until you feel a gentle chest stretch.', 'Press away without shrugging your shoulders.']::text[], array['Keep ribs down and glutes gently squeezed.', 'Move in a straight, controlled path.']::text[], '- Letting hips sag or pike excessively.
- Flaring elbows to 90 degrees.
- Bouncing or rushing reps.', array['Letting hips sag or pike excessively.', 'Flaring elbows to 90 degrees.', 'Bouncing or rushing reps.']::text[], array['close_grip_push_up', 'dumbbell_bench_press', 'barbell_bench_press']::text[], array['barbell_bench_press', 'decline_push_up']::text[], array['dumbbell_floor_press', 'incline_push_up']::text[], 3, '6-15', null, 75, array['wrist', 'shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and glutes gently squeezed.", "Move in a straight, controlled path."]}'::jsonb, null),
  ('decline_push_up', 'Decline push-up', 'push', 'chest', array['chest']::text[], array['shoulders', 'triceps', 'core']::text[], 'horizontal_push', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'advanced', 'low', false, '1. Place feet on a sturdy chair and hands on the floor.
2. Brace your core and keep wrists stacked over elbows.
3. Lower with control until you feel a gentle chest stretch.
4. Press away without shrugging your shoulders.', array['Place feet on a sturdy chair and hands on the floor.', 'Brace your core and keep wrists stacked over elbows.', 'Lower with control until you feel a gentle chest stretch.', 'Press away without shrugging your shoulders.']::text[], array['Keep ribs down and glutes gently squeezed.', 'Move in a straight, controlled path.']::text[], '- Letting hips sag or pike excessively.
- Flaring elbows to 90 degrees.
- Bouncing or rushing reps.', array['Letting hips sag or pike excessively.', 'Flaring elbows to 90 degrees.', 'Bouncing or rushing reps.']::text[], array['barbell_bench_press', 'close_grip_push_up', 'dumbbell_bench_press']::text[], array[]::text[], array['close_grip_push_up', 'dumbbell_bench_press']::text[], 3, '6-12', null, 90, array['wrist', 'shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and glutes gently squeezed.", "Move in a straight, controlled path."]}'::jsonb, null),
  ('dumbbell_floor_press', 'Dumbbell floor press', 'push', 'chest', array['chest']::text[], array['triceps', 'shoulders']::text[], 'horizontal_push', array['dumbbells', 'yoga_mat']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Lie on your back holding dumbbells above your chest.
2. Brace your core and keep wrists stacked over elbows.
3. Lower with control until you feel a gentle chest stretch.
4. Press away without shrugging your shoulders.', array['Lie on your back holding dumbbells above your chest.', 'Brace your core and keep wrists stacked over elbows.', 'Lower with control until you feel a gentle chest stretch.', 'Press away without shrugging your shoulders.']::text[], array['Keep ribs down and glutes gently squeezed.', 'Move in a straight, controlled path.']::text[], '- Letting hips sag or pike excessively.
- Flaring elbows to 90 degrees.
- Bouncing or rushing reps.', array['Letting hips sag or pike excessively.', 'Flaring elbows to 90 degrees.', 'Bouncing or rushing reps.']::text[], array['incline_push_up', 'knee_push_up', 'machine_chest_press']::text[], array['close_grip_push_up', 'dumbbell_bench_press']::text[], array[]::text[], 3, '8-12', null, 75, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and glutes gently squeezed.", "Move in a straight, controlled path."]}'::jsonb, null),
  ('dumbbell_bench_press', 'Dumbbell bench press', 'push', 'chest', array['chest']::text[], array['triceps', 'shoulders']::text[], 'horizontal_push', array['dumbbells', 'bench']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Lie on a bench holding dumbbells above your chest.
2. Brace your core and keep wrists stacked over elbows.
3. Lower with control until you feel a gentle chest stretch.
4. Press away without shrugging your shoulders.', array['Lie on a bench holding dumbbells above your chest.', 'Brace your core and keep wrists stacked over elbows.', 'Lower with control until you feel a gentle chest stretch.', 'Press away without shrugging your shoulders.']::text[], array['Keep ribs down and glutes gently squeezed.', 'Move in a straight, controlled path.']::text[], '- Letting hips sag or pike excessively.
- Flaring elbows to 90 degrees.
- Bouncing or rushing reps.', array['Letting hips sag or pike excessively.', 'Flaring elbows to 90 degrees.', 'Bouncing or rushing reps.']::text[], array['close_grip_push_up', 'push_up', 'barbell_bench_press']::text[], array['barbell_bench_press', 'decline_push_up']::text[], array['dumbbell_floor_press', 'incline_push_up']::text[], 3, '8-12', null, 90, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and glutes gently squeezed.", "Move in a straight, controlled path."]}'::jsonb, null),
  ('barbell_bench_press', 'Barbell bench press', 'push', 'chest', array['chest']::text[], array['triceps', 'shoulders']::text[], 'horizontal_push', array['barbell', 'bench']::text[], array['gym']::text[], 'advanced', 'low', false, '1. Lie on a bench and grip the bar slightly wider than shoulder width; use a spotter or safety arms.
2. Brace your core and keep wrists stacked over elbows.
3. Lower with control until you feel a gentle chest stretch.
4. Press away without shrugging your shoulders.', array['Lie on a bench and grip the bar slightly wider than shoulder width; use a spotter or safety arms.', 'Brace your core and keep wrists stacked over elbows.', 'Lower with control until you feel a gentle chest stretch.', 'Press away without shrugging your shoulders.']::text[], array['Keep ribs down and glutes gently squeezed.', 'Move in a straight, controlled path.']::text[], '- Letting hips sag or pike excessively.
- Flaring elbows to 90 degrees.
- Bouncing or rushing reps.', array['Letting hips sag or pike excessively.', 'Flaring elbows to 90 degrees.', 'Bouncing or rushing reps.']::text[], array['decline_push_up', 'close_grip_push_up', 'dumbbell_bench_press']::text[], array[]::text[], array['close_grip_push_up', 'dumbbell_bench_press']::text[], 4, '4-8', null, 150, array['shoulder', 'wrist']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and glutes gently squeezed.", "Move in a straight, controlled path."]}'::jsonb, null),
  ('machine_chest_press', 'Machine chest press', 'push', 'chest', array['chest']::text[], array['triceps', 'shoulders']::text[], 'horizontal_push', array['chest_press_machine']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Adjust the seat so handles align with mid-chest.
2. Brace your core and keep wrists stacked over elbows.
3. Lower with control until you feel a gentle chest stretch.
4. Press away without shrugging your shoulders.', array['Adjust the seat so handles align with mid-chest.', 'Brace your core and keep wrists stacked over elbows.', 'Lower with control until you feel a gentle chest stretch.', 'Press away without shrugging your shoulders.']::text[], array['Keep ribs down and glutes gently squeezed.', 'Move in a straight, controlled path.']::text[], '- Letting hips sag or pike excessively.
- Flaring elbows to 90 degrees.
- Bouncing or rushing reps.', array['Letting hips sag or pike excessively.', 'Flaring elbows to 90 degrees.', 'Bouncing or rushing reps.']::text[], array['dumbbell_floor_press', 'incline_push_up', 'knee_push_up']::text[], array['close_grip_push_up', 'dumbbell_bench_press']::text[], array[]::text[], 3, '8-12', null, 75, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and glutes gently squeezed.", "Move in a straight, controlled path."]}'::jsonb, null),
  ('cable_chest_fly', 'Cable chest fly', 'push', 'chest', array['chest']::text[], array['shoulders']::text[], 'isolation_push', array['cable_machine']::text[], array['gym']::text[], 'intermediate', 'low', false, '1. Stand between cable pulleys with a slight bend in the elbows.
2. Move only at the target joint with a controlled tempo.
3. Pause briefly at peak contraction.
4. Return slowly to the start.', array['Stand between cable pulleys with a slight bend in the elbows.', 'Move only at the target joint with a controlled tempo.', 'Pause briefly at peak contraction.', 'Return slowly to the start.']::text[], array['Keep the rest of the body still.', 'Use a load you fully control.']::text[], '- Swinging or using momentum.
- Choosing a load that changes your form.
- Rushing the lowering phase.', array['Swinging or using momentum.', 'Choosing a load that changes your form.', 'Rushing the lowering phase.']::text[], array['chair_dip', 'band_lateral_raise', 'cable_triceps_pushdown']::text[], array[]::text[], array['band_lateral_raise', 'cable_triceps_pushdown']::text[], 3, '10-15', null, 60, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep the rest of the body still.", "Use a load you fully control."]}'::jsonb, null),
  ('band_chest_press', 'Resistance-band chest press', 'push', 'chest', array['chest']::text[], array['triceps', 'shoulders']::text[], 'horizontal_push', array['resistance_band']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Anchor the band behind you at chest height.
2. Brace your core and keep wrists stacked over elbows.
3. Lower with control until you feel a gentle chest stretch.
4. Press away without shrugging your shoulders.', array['Anchor the band behind you at chest height.', 'Brace your core and keep wrists stacked over elbows.', 'Lower with control until you feel a gentle chest stretch.', 'Press away without shrugging your shoulders.']::text[], array['Keep ribs down and glutes gently squeezed.', 'Move in a straight, controlled path.']::text[], '- Letting hips sag or pike excessively.
- Flaring elbows to 90 degrees.
- Bouncing or rushing reps.', array['Letting hips sag or pike excessively.', 'Flaring elbows to 90 degrees.', 'Bouncing or rushing reps.']::text[], array['dumbbell_floor_press', 'incline_push_up', 'knee_push_up']::text[], array['close_grip_push_up', 'dumbbell_bench_press']::text[], array[]::text[], 3, '10-15', null, 60, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and glutes gently squeezed.", "Move in a straight, controlled path."]}'::jsonb, null),
  ('pike_push_up', 'Pike push-up', 'push', 'shoulders', array['shoulders']::text[], array['triceps', 'chest']::text[], 'vertical_push', array['bodyweight']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. From a plank, walk feet in and lift hips into an inverted V.
2. Brace your core and squeeze your glutes.
3. Press up until arms are nearly straight.
4. Lower slowly to the start position.', array['From a plank, walk feet in and lift hips into an inverted V.', 'Brace your core and squeeze your glutes.', 'Press up until arms are nearly straight.', 'Lower slowly to the start position.']::text[], array['Keep ribs down; do not arch your back.', 'Forearms stay vertical.']::text[], '- Arching the lower back.
- Shrugging shoulders to ears.
- Using momentum.', array['Arching the lower back.', 'Shrugging shoulders to ears.', 'Using momentum.']::text[], array['barbell_overhead_press', 'dumbbell_shoulder_press', 'machine_shoulder_press']::text[], array['barbell_overhead_press']::text[], array['dumbbell_shoulder_press', 'machine_shoulder_press']::text[], 3, '6-12', null, 90, array['shoulder', 'wrist', 'neck']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down; do not arch your back.", "Forearms stay vertical."]}'::jsonb, null),
  ('dumbbell_shoulder_press', 'Dumbbell shoulder press', 'push', 'shoulders', array['shoulders']::text[], array['triceps', 'core']::text[], 'vertical_push', array['dumbbells']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Hold dumbbells at shoulder height, seated or standing tall.
2. Brace your core and squeeze your glutes.
3. Press up until arms are nearly straight.
4. Lower slowly to the start position.', array['Hold dumbbells at shoulder height, seated or standing tall.', 'Brace your core and squeeze your glutes.', 'Press up until arms are nearly straight.', 'Lower slowly to the start position.']::text[], array['Keep ribs down; do not arch your back.', 'Forearms stay vertical.']::text[], '- Arching the lower back.
- Shrugging shoulders to ears.
- Using momentum.', array['Arching the lower back.', 'Shrugging shoulders to ears.', 'Using momentum.']::text[], array['machine_shoulder_press', 'pike_push_up', 'barbell_overhead_press']::text[], array['pike_push_up', 'barbell_overhead_press']::text[], array[]::text[], 3, '8-12', null, 75, array['shoulder', 'back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down; do not arch your back.", "Forearms stay vertical."]}'::jsonb, null),
  ('machine_shoulder_press', 'Machine shoulder press', 'push', 'shoulders', array['shoulders']::text[], array['triceps']::text[], 'vertical_push', array['shoulder_press_machine']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Adjust the seat so handles start near shoulder height.
2. Brace your core and squeeze your glutes.
3. Press up until arms are nearly straight.
4. Lower slowly to the start position.', array['Adjust the seat so handles start near shoulder height.', 'Brace your core and squeeze your glutes.', 'Press up until arms are nearly straight.', 'Lower slowly to the start position.']::text[], array['Keep ribs down; do not arch your back.', 'Forearms stay vertical.']::text[], '- Arching the lower back.
- Shrugging shoulders to ears.
- Using momentum.', array['Arching the lower back.', 'Shrugging shoulders to ears.', 'Using momentum.']::text[], array['dumbbell_shoulder_press', 'pike_push_up', 'barbell_overhead_press']::text[], array['pike_push_up', 'barbell_overhead_press']::text[], array[]::text[], 3, '8-12', null, 75, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down; do not arch your back.", "Forearms stay vertical."]}'::jsonb, null),
  ('barbell_overhead_press', 'Barbell overhead press', 'push', 'shoulders', array['shoulders']::text[], array['triceps', 'core']::text[], 'vertical_push', array['barbell']::text[], array['gym']::text[], 'advanced', 'low', false, '1. Hold the bar at upper-chest height with forearms vertical.
2. Brace your core and squeeze your glutes.
3. Press up until arms are nearly straight.
4. Lower slowly to the start position.', array['Hold the bar at upper-chest height with forearms vertical.', 'Brace your core and squeeze your glutes.', 'Press up until arms are nearly straight.', 'Lower slowly to the start position.']::text[], array['Keep ribs down; do not arch your back.', 'Forearms stay vertical.']::text[], '- Arching the lower back.
- Shrugging shoulders to ears.
- Using momentum.', array['Arching the lower back.', 'Shrugging shoulders to ears.', 'Using momentum.']::text[], array['pike_push_up', 'dumbbell_shoulder_press', 'machine_shoulder_press']::text[], array[]::text[], array['pike_push_up', 'dumbbell_shoulder_press']::text[], 4, '4-8', null, 150, array['shoulder', 'back', 'wrist']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down; do not arch your back.", "Forearms stay vertical."]}'::jsonb, null),
  ('dumbbell_lateral_raise', 'Dumbbell lateral raise', 'push', 'shoulders', array['shoulders']::text[], array[]::text[], 'isolation_push', array['dumbbells']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Hold light dumbbells by your sides with a slight elbow bend.
2. Move only at the target joint with a controlled tempo.
3. Pause briefly at peak contraction.
4. Return slowly to the start.', array['Hold light dumbbells by your sides with a slight elbow bend.', 'Move only at the target joint with a controlled tempo.', 'Pause briefly at peak contraction.', 'Return slowly to the start.']::text[], array['Keep the rest of the body still.', 'Use a load you fully control.']::text[], '- Swinging or using momentum.
- Choosing a load that changes your form.
- Rushing the lowering phase.', array['Swinging or using momentum.', 'Choosing a load that changes your form.', 'Rushing the lowering phase.']::text[], array['band_lateral_raise', 'cable_triceps_pushdown', 'dumbbell_overhead_extension']::text[], array['cable_chest_fly', 'chair_dip']::text[], array[]::text[], 3, '10-15', null, 60, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep the rest of the body still.", "Use a load you fully control."]}'::jsonb, null),
  ('band_lateral_raise', 'Band lateral raise', 'push', 'shoulders', array['shoulders']::text[], array[]::text[], 'isolation_push', array['resistance_band']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand on the band holding the ends by your sides.
2. Move only at the target joint with a controlled tempo.
3. Pause briefly at peak contraction.
4. Return slowly to the start.', array['Stand on the band holding the ends by your sides.', 'Move only at the target joint with a controlled tempo.', 'Pause briefly at peak contraction.', 'Return slowly to the start.']::text[], array['Keep the rest of the body still.', 'Use a load you fully control.']::text[], '- Swinging or using momentum.
- Choosing a load that changes your form.
- Rushing the lowering phase.', array['Swinging or using momentum.', 'Choosing a load that changes your form.', 'Rushing the lowering phase.']::text[], array['cable_triceps_pushdown', 'dumbbell_lateral_raise', 'dumbbell_overhead_extension']::text[], array['cable_chest_fly', 'chair_dip']::text[], array[]::text[], 3, '10-15', null, 60, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep the rest of the body still.", "Use a load you fully control."]}'::jsonb, null),
  ('cable_triceps_pushdown', 'Cable triceps pushdown', 'push', 'triceps', array['triceps']::text[], array[]::text[], 'isolation_push', array['cable_machine']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Face a high cable with elbows pinned by your sides.
2. Move only at the target joint with a controlled tempo.
3. Pause briefly at peak contraction.
4. Return slowly to the start.', array['Face a high cable with elbows pinned by your sides.', 'Move only at the target joint with a controlled tempo.', 'Pause briefly at peak contraction.', 'Return slowly to the start.']::text[], array['Keep the rest of the body still.', 'Use a load you fully control.']::text[], '- Swinging or using momentum.
- Choosing a load that changes your form.
- Rushing the lowering phase.', array['Swinging or using momentum.', 'Choosing a load that changes your form.', 'Rushing the lowering phase.']::text[], array['band_lateral_raise', 'dumbbell_lateral_raise', 'dumbbell_overhead_extension']::text[], array['cable_chest_fly', 'chair_dip']::text[], array[]::text[], 3, '10-15', null, 60, array['elbow']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep the rest of the body still.", "Use a load you fully control."]}'::jsonb, null),
  ('chair_dip', 'Chair dip', 'push', 'triceps', array['triceps']::text[], array['chest', 'shoulders']::text[], 'isolation_push', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Place hands on a sturdy chair edge behind you, feet on the floor.
2. Move only at the target joint with a controlled tempo.
3. Pause briefly at peak contraction.
4. Return slowly to the start.', array['Place hands on a sturdy chair edge behind you, feet on the floor.', 'Move only at the target joint with a controlled tempo.', 'Pause briefly at peak contraction.', 'Return slowly to the start.']::text[], array['Keep the rest of the body still.', 'Use a load you fully control.']::text[], '- Swinging or using momentum.
- Choosing a load that changes your form.
- Rushing the lowering phase.', array['Swinging or using momentum.', 'Choosing a load that changes your form.', 'Rushing the lowering phase.']::text[], array['cable_chest_fly', 'band_lateral_raise', 'cable_triceps_pushdown']::text[], array[]::text[], array['band_lateral_raise', 'cable_triceps_pushdown']::text[], 3, '8-12', null, 75, array['shoulder', 'wrist']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep the rest of the body still.", "Use a load you fully control."]}'::jsonb, null),
  ('dumbbell_overhead_extension', 'Dumbbell overhead extension', 'push', 'triceps', array['triceps']::text[], array[]::text[], 'isolation_push', array['dumbbells']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Hold one dumbbell overhead with both hands.
2. Move only at the target joint with a controlled tempo.
3. Pause briefly at peak contraction.
4. Return slowly to the start.', array['Hold one dumbbell overhead with both hands.', 'Move only at the target joint with a controlled tempo.', 'Pause briefly at peak contraction.', 'Return slowly to the start.']::text[], array['Keep the rest of the body still.', 'Use a load you fully control.']::text[], '- Swinging or using momentum.
- Choosing a load that changes your form.
- Rushing the lowering phase.', array['Swinging or using momentum.', 'Choosing a load that changes your form.', 'Rushing the lowering phase.']::text[], array['band_lateral_raise', 'cable_triceps_pushdown', 'dumbbell_lateral_raise']::text[], array['cable_chest_fly', 'chair_dip']::text[], array[]::text[], 3, '10-15', null, 60, array['elbow', 'shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep the rest of the body still.", "Use a load you fully control."]}'::jsonb, null),
  ('close_grip_push_up', 'Close-grip push-up', 'push', 'triceps', array['triceps']::text[], array['chest', 'shoulders']::text[], 'horizontal_push', array['bodyweight']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Start in a plank with hands under your sternum.
2. Brace your core and keep wrists stacked over elbows.
3. Lower with control until you feel a gentle chest stretch.
4. Press away without shrugging your shoulders.', array['Start in a plank with hands under your sternum.', 'Brace your core and keep wrists stacked over elbows.', 'Lower with control until you feel a gentle chest stretch.', 'Press away without shrugging your shoulders.']::text[], array['Keep ribs down and glutes gently squeezed.', 'Move in a straight, controlled path.']::text[], '- Letting hips sag or pike excessively.
- Flaring elbows to 90 degrees.
- Bouncing or rushing reps.', array['Letting hips sag or pike excessively.', 'Flaring elbows to 90 degrees.', 'Bouncing or rushing reps.']::text[], array['dumbbell_bench_press', 'push_up', 'barbell_bench_press']::text[], array['barbell_bench_press', 'decline_push_up']::text[], array['dumbbell_floor_press', 'incline_push_up']::text[], 3, '6-12', null, 75, array['wrist', 'shoulder', 'elbow']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and glutes gently squeezed.", "Move in a straight, controlled path."]}'::jsonb, null),
  ('band_row', 'Resistance-band row', 'pull', 'back', array['back']::text[], array['biceps', 'shoulders']::text[], 'horizontal_pull', array['resistance_band']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Anchor the band at chest height and hold both ends.
2. Set your shoulders down and back.
3. Pull elbows toward your ribs, squeezing shoulder blades.
4. Return slowly to straight arms.', array['Anchor the band at chest height and hold both ends.', 'Set your shoulders down and back.', 'Pull elbows toward your ribs, squeezing shoulder blades.', 'Return slowly to straight arms.']::text[], array['Chest tall, neck neutral.', 'Lead with elbows, not hands.']::text[], '- Shrugging or rolling shoulders forward.
- Jerking the weight.
- Rounding the back.', array['Shrugging or rolling shoulders forward.', 'Jerking the weight.', 'Rounding the back.']::text[], array['band_pull_apart', 'cable_face_pull', 'one_arm_dumbbell_row']::text[], array['chest_supported_row', 'dumbbell_bent_over_row']::text[], array[]::text[], 3, '10-15', null, 60, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest tall, neck neutral.", "Lead with elbows, not hands."]}'::jsonb, null),
  ('dumbbell_bent_over_row', 'Dumbbell bent-over row', 'pull', 'back', array['back']::text[], array['biceps', 'shoulders']::text[], 'horizontal_pull', array['dumbbells']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Hinge at the hips with a flat back, dumbbells hanging below shoulders.
2. Set your shoulders down and back.
3. Pull elbows toward your ribs, squeezing shoulder blades.
4. Return slowly to straight arms.', array['Hinge at the hips with a flat back, dumbbells hanging below shoulders.', 'Set your shoulders down and back.', 'Pull elbows toward your ribs, squeezing shoulder blades.', 'Return slowly to straight arms.']::text[], array['Chest tall, neck neutral.', 'Lead with elbows, not hands.']::text[], '- Shrugging or rolling shoulders forward.
- Jerking the weight.
- Rounding the back.', array['Shrugging or rolling shoulders forward.', 'Jerking the weight.', 'Rounding the back.']::text[], array['chest_supported_row', 'inverted_row', 'band_pull_apart']::text[], array[]::text[], array['band_pull_apart', 'cable_face_pull']::text[], 3, '8-12', null, 90, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest tall, neck neutral.", "Lead with elbows, not hands."]}'::jsonb, null),
  ('one_arm_dumbbell_row', 'One-arm dumbbell row', 'pull', 'back', array['back']::text[], array['biceps', 'core']::text[], 'horizontal_pull', array['dumbbells', 'chair']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Support one hand on a chair and hold a dumbbell in the other.
2. Set your shoulders down and back.
3. Pull elbows toward your ribs, squeezing shoulder blades.
4. Return slowly to straight arms.', array['Support one hand on a chair and hold a dumbbell in the other.', 'Set your shoulders down and back.', 'Pull elbows toward your ribs, squeezing shoulder blades.', 'Return slowly to straight arms.']::text[], array['Chest tall, neck neutral.', 'Lead with elbows, not hands.']::text[], '- Shrugging or rolling shoulders forward.
- Jerking the weight.
- Rounding the back.', array['Shrugging or rolling shoulders forward.', 'Jerking the weight.', 'Rounding the back.']::text[], array['band_pull_apart', 'cable_face_pull', 'band_row']::text[], array['chest_supported_row', 'dumbbell_bent_over_row']::text[], array[]::text[], 3, '8-12 each side', null, 75, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest tall, neck neutral.", "Lead with elbows, not hands."]}'::jsonb, null),
  ('seated_cable_row', 'Seated cable row', 'pull', 'back', array['back']::text[], array['biceps', 'shoulders']::text[], 'horizontal_pull', array['cable_machine']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Sit tall facing a cable row station, feet braced.
2. Set your shoulders down and back.
3. Pull elbows toward your ribs, squeezing shoulder blades.
4. Return slowly to straight arms.', array['Sit tall facing a cable row station, feet braced.', 'Set your shoulders down and back.', 'Pull elbows toward your ribs, squeezing shoulder blades.', 'Return slowly to straight arms.']::text[], array['Chest tall, neck neutral.', 'Lead with elbows, not hands.']::text[], '- Shrugging or rolling shoulders forward.
- Jerking the weight.
- Rounding the back.', array['Shrugging or rolling shoulders forward.', 'Jerking the weight.', 'Rounding the back.']::text[], array['band_pull_apart', 'cable_face_pull', 'one_arm_dumbbell_row']::text[], array['chest_supported_row', 'dumbbell_bent_over_row']::text[], array[]::text[], 3, '8-12', null, 75, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest tall, neck neutral.", "Lead with elbows, not hands."]}'::jsonb, null),
  ('chest_supported_row', 'Chest-supported dumbbell row', 'pull', 'back', array['back']::text[], array['biceps', 'shoulders']::text[], 'horizontal_pull', array['dumbbells', 'bench']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Lie chest-down on an incline bench holding dumbbells.
2. Set your shoulders down and back.
3. Pull elbows toward your ribs, squeezing shoulder blades.
4. Return slowly to straight arms.', array['Lie chest-down on an incline bench holding dumbbells.', 'Set your shoulders down and back.', 'Pull elbows toward your ribs, squeezing shoulder blades.', 'Return slowly to straight arms.']::text[], array['Chest tall, neck neutral.', 'Lead with elbows, not hands.']::text[], '- Shrugging or rolling shoulders forward.
- Jerking the weight.
- Rounding the back.', array['Shrugging or rolling shoulders forward.', 'Jerking the weight.', 'Rounding the back.']::text[], array['dumbbell_bent_over_row', 'inverted_row', 'band_pull_apart']::text[], array[]::text[], array['band_pull_apart', 'cable_face_pull']::text[], 3, '8-12', null, 90, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest tall, neck neutral.", "Lead with elbows, not hands."]}'::jsonb, null),
  ('lat_pulldown', 'Lat pulldown', 'pull', 'back', array['back']::text[], array['biceps', 'shoulders']::text[], 'vertical_pull', array['lat_pulldown_machine']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Sit at the pulldown station and grip the bar wider than shoulders.
2. Start from a controlled hang or stretch.
3. Pull elbows down toward your ribs.
4. Lower slowly to the start.', array['Sit at the pulldown station and grip the bar wider than shoulders.', 'Start from a controlled hang or stretch.', 'Pull elbows down toward your ribs.', 'Lower slowly to the start.']::text[], array['Keep ribs down and avoid swinging.', 'Think elbows to pockets.']::text[], '- Kipping or swinging.
- Shrugging shoulders up.
- Dropping quickly from the top.', array['Kipping or swinging.', 'Shrugging shoulders up.', 'Dropping quickly from the top.']::text[], array['band_lat_pulldown', 'dead_hang', 'assisted_pull_up']::text[], array['assisted_pull_up', 'scapular_pull']::text[], array[]::text[], 3, '8-12', null, 90, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and avoid swinging.", "Think elbows to pockets."]}'::jsonb, null),
  ('band_lat_pulldown', 'Band lat pulldown', 'pull', 'back', array['back']::text[], array['biceps']::text[], 'vertical_pull', array['resistance_band']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Anchor the band high and kneel or sit facing it.
2. Start from a controlled hang or stretch.
3. Pull elbows down toward your ribs.
4. Lower slowly to the start.', array['Anchor the band high and kneel or sit facing it.', 'Start from a controlled hang or stretch.', 'Pull elbows down toward your ribs.', 'Lower slowly to the start.']::text[], array['Keep ribs down and avoid swinging.', 'Think elbows to pockets.']::text[], '- Kipping or swinging.
- Shrugging shoulders up.
- Dropping quickly from the top.', array['Kipping or swinging.', 'Shrugging shoulders up.', 'Dropping quickly from the top.']::text[], array['dead_hang', 'lat_pulldown', 'assisted_pull_up']::text[], array['assisted_pull_up', 'scapular_pull']::text[], array[]::text[], 3, '10-15', null, 60, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and avoid swinging.", "Think elbows to pockets."]}'::jsonb, null),
  ('assisted_pull_up', 'Assisted pull-up', 'pull', 'back', array['back']::text[], array['biceps', 'core']::text[], 'vertical_pull', array['pull_up_bar', 'resistance_band']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Loop a band over the bar and place a knee or foot in it.
2. Start from a controlled hang or stretch.
3. Pull elbows down toward your ribs.
4. Lower slowly to the start.', array['Loop a band over the bar and place a knee or foot in it.', 'Start from a controlled hang or stretch.', 'Pull elbows down toward your ribs.', 'Lower slowly to the start.']::text[], array['Keep ribs down and avoid swinging.', 'Think elbows to pockets.']::text[], '- Kipping or swinging.
- Shrugging shoulders up.
- Dropping quickly from the top.', array['Kipping or swinging.', 'Shrugging shoulders up.', 'Dropping quickly from the top.']::text[], array['scapular_pull', 'band_lat_pulldown', 'chin_up']::text[], array['chin_up', 'pull_up']::text[], array['band_lat_pulldown', 'dead_hang']::text[], 3, '5-10', null, 120, array['shoulder', 'elbow']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and avoid swinging.", "Think elbows to pockets."]}'::jsonb, null),
  ('pull_up', 'Pull-up', 'pull', 'back', array['back']::text[], array['biceps', 'core']::text[], 'vertical_pull', array['pull_up_bar']::text[], array['home', 'gym']::text[], 'advanced', 'low', false, '1. Hang from the bar with an overhand grip wider than shoulders.
2. Start from a controlled hang or stretch.
3. Pull elbows down toward your ribs.
4. Lower slowly to the start.', array['Hang from the bar with an overhand grip wider than shoulders.', 'Start from a controlled hang or stretch.', 'Pull elbows down toward your ribs.', 'Lower slowly to the start.']::text[], array['Keep ribs down and avoid swinging.', 'Think elbows to pockets.']::text[], '- Kipping or swinging.
- Shrugging shoulders up.
- Dropping quickly from the top.', array['Kipping or swinging.', 'Shrugging shoulders up.', 'Dropping quickly from the top.']::text[], array['chin_up', 'assisted_pull_up', 'scapular_pull']::text[], array[]::text[], array['assisted_pull_up', 'scapular_pull']::text[], 4, '3-8', null, 150, array['shoulder', 'elbow']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and avoid swinging.", "Think elbows to pockets."]}'::jsonb, null),
  ('chin_up', 'Chin-up', 'pull', 'back', array['back']::text[], array['biceps', 'core']::text[], 'vertical_pull', array['pull_up_bar']::text[], array['home', 'gym']::text[], 'advanced', 'low', false, '1. Hang from the bar with an underhand shoulder-width grip.
2. Start from a controlled hang or stretch.
3. Pull elbows down toward your ribs.
4. Lower slowly to the start.', array['Hang from the bar with an underhand shoulder-width grip.', 'Start from a controlled hang or stretch.', 'Pull elbows down toward your ribs.', 'Lower slowly to the start.']::text[], array['Keep ribs down and avoid swinging.', 'Think elbows to pockets.']::text[], '- Kipping or swinging.
- Shrugging shoulders up.
- Dropping quickly from the top.', array['Kipping or swinging.', 'Shrugging shoulders up.', 'Dropping quickly from the top.']::text[], array['pull_up', 'assisted_pull_up', 'scapular_pull']::text[], array[]::text[], array['assisted_pull_up', 'scapular_pull']::text[], 4, '3-8', null, 150, array['shoulder', 'elbow']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and avoid swinging.", "Think elbows to pockets."]}'::jsonb, null),
  ('inverted_row', 'Inverted row', 'pull', 'back', array['back']::text[], array['biceps', 'core']::text[], 'horizontal_pull', array['bodyweight', 'barbell']::text[], array['gym']::text[], 'intermediate', 'low', false, '1. Set a bar at hip height and hang beneath it with heels on the floor.
2. Set your shoulders down and back.
3. Pull elbows toward your ribs, squeezing shoulder blades.
4. Return slowly to straight arms.', array['Set a bar at hip height and hang beneath it with heels on the floor.', 'Set your shoulders down and back.', 'Pull elbows toward your ribs, squeezing shoulder blades.', 'Return slowly to straight arms.']::text[], array['Chest tall, neck neutral.', 'Lead with elbows, not hands.']::text[], '- Shrugging or rolling shoulders forward.
- Jerking the weight.
- Rounding the back.', array['Shrugging or rolling shoulders forward.', 'Jerking the weight.', 'Rounding the back.']::text[], array['chest_supported_row', 'dumbbell_bent_over_row', 'band_pull_apart']::text[], array[]::text[], array['band_pull_apart', 'cable_face_pull']::text[], 3, '8-12', null, 90, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest tall, neck neutral.", "Lead with elbows, not hands."]}'::jsonb, null),
  ('cable_face_pull', 'Cable face pull', 'pull', 'shoulders', array['shoulders']::text[], array['back']::text[], 'horizontal_pull', array['cable_machine']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Face a cable set at eye height holding a rope attachment.
2. Set your shoulders down and back.
3. Pull elbows toward your ribs, squeezing shoulder blades.
4. Return slowly to straight arms.', array['Face a cable set at eye height holding a rope attachment.', 'Set your shoulders down and back.', 'Pull elbows toward your ribs, squeezing shoulder blades.', 'Return slowly to straight arms.']::text[], array['Chest tall, neck neutral.', 'Lead with elbows, not hands.']::text[], '- Shrugging or rolling shoulders forward.
- Jerking the weight.
- Rounding the back.', array['Shrugging or rolling shoulders forward.', 'Jerking the weight.', 'Rounding the back.']::text[], array['band_pull_apart', 'one_arm_dumbbell_row', 'band_row']::text[], array['chest_supported_row', 'dumbbell_bent_over_row']::text[], array[]::text[], 3, '12-15', null, 60, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest tall, neck neutral.", "Lead with elbows, not hands."]}'::jsonb, null),
  ('band_pull_apart', 'Band pull-apart', 'pull', 'shoulders', array['shoulders']::text[], array['back']::text[], 'horizontal_pull', array['resistance_band']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Hold a light band in front of your chest with straight arms.
2. Set your shoulders down and back.
3. Pull elbows toward your ribs, squeezing shoulder blades.
4. Return slowly to straight arms.', array['Hold a light band in front of your chest with straight arms.', 'Set your shoulders down and back.', 'Pull elbows toward your ribs, squeezing shoulder blades.', 'Return slowly to straight arms.']::text[], array['Chest tall, neck neutral.', 'Lead with elbows, not hands.']::text[], '- Shrugging or rolling shoulders forward.
- Jerking the weight.
- Rounding the back.', array['Shrugging or rolling shoulders forward.', 'Jerking the weight.', 'Rounding the back.']::text[], array['cable_face_pull', 'one_arm_dumbbell_row', 'band_row']::text[], array['chest_supported_row', 'dumbbell_bent_over_row']::text[], array[]::text[], 3, '12-15', null, 45, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest tall, neck neutral.", "Lead with elbows, not hands."]}'::jsonb, null),
  ('dumbbell_rear_delt_fly', 'Dumbbell rear-delt fly', 'pull', 'shoulders', array['shoulders']::text[], array['back']::text[], 'isolation_pull', array['dumbbells']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Hinge forward holding light dumbbells below your chest.
2. Keep elbows pinned and still.
3. Curl or move through a full comfortable range.
4. Lower slowly under control.', array['Hinge forward holding light dumbbells below your chest.', 'Keep elbows pinned and still.', 'Curl or move through a full comfortable range.', 'Lower slowly under control.']::text[], array['Stand tall without leaning back.', 'Control the return.']::text[], '- Swinging the torso.
- Letting elbows drift forward.
- Rushing reps.', array['Swinging the torso.', 'Letting elbows drift forward.', 'Rushing reps.']::text[], array['barbell_curl', 'cable_curl', 'dumbbell_biceps_curl']::text[], array[]::text[], array['cable_curl', 'dumbbell_biceps_curl']::text[], 3, '10-15', null, 60, array['shoulder', 'back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Stand tall without leaning back.", "Control the return."]}'::jsonb, null),
  ('dumbbell_biceps_curl', 'Dumbbell biceps curl', 'pull', 'biceps', array['biceps']::text[], array['forearms']::text[], 'isolation_pull', array['dumbbells']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand tall holding dumbbells by your sides, palms forward.
2. Keep elbows pinned and still.
3. Curl or move through a full comfortable range.
4. Lower slowly under control.', array['Stand tall holding dumbbells by your sides, palms forward.', 'Keep elbows pinned and still.', 'Curl or move through a full comfortable range.', 'Lower slowly under control.']::text[], array['Stand tall without leaning back.', 'Control the return.']::text[], '- Swinging the torso.
- Letting elbows drift forward.
- Rushing reps.', array['Swinging the torso.', 'Letting elbows drift forward.', 'Rushing reps.']::text[], array['cable_curl', 'hammer_curl', 'barbell_curl']::text[], array['barbell_curl', 'dumbbell_rear_delt_fly']::text[], array[]::text[], 3, '10-15', null, 60, array['elbow', 'wrist']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Stand tall without leaning back.", "Control the return."]}'::jsonb, null),
  ('hammer_curl', 'Dumbbell hammer curl', 'pull', 'biceps', array['biceps']::text[], array['forearms']::text[], 'isolation_pull', array['dumbbells']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Hold dumbbells by your sides with palms facing each other.
2. Keep elbows pinned and still.
3. Curl or move through a full comfortable range.
4. Lower slowly under control.', array['Hold dumbbells by your sides with palms facing each other.', 'Keep elbows pinned and still.', 'Curl or move through a full comfortable range.', 'Lower slowly under control.']::text[], array['Stand tall without leaning back.', 'Control the return.']::text[], '- Swinging the torso.
- Letting elbows drift forward.
- Rushing reps.', array['Swinging the torso.', 'Letting elbows drift forward.', 'Rushing reps.']::text[], array['cable_curl', 'dumbbell_biceps_curl', 'barbell_curl']::text[], array['barbell_curl', 'dumbbell_rear_delt_fly']::text[], array[]::text[], 3, '10-15', null, 60, array['elbow', 'wrist']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Stand tall without leaning back.", "Control the return."]}'::jsonb, null),
  ('barbell_curl', 'Barbell curl', 'pull', 'biceps', array['biceps']::text[], array['forearms']::text[], 'isolation_pull', array['barbell']::text[], array['gym']::text[], 'intermediate', 'low', false, '1. Hold a barbell in front of your thighs with an underhand grip.
2. Keep elbows pinned and still.
3. Curl or move through a full comfortable range.
4. Lower slowly under control.', array['Hold a barbell in front of your thighs with an underhand grip.', 'Keep elbows pinned and still.', 'Curl or move through a full comfortable range.', 'Lower slowly under control.']::text[], array['Stand tall without leaning back.', 'Control the return.']::text[], '- Swinging the torso.
- Letting elbows drift forward.
- Rushing reps.', array['Swinging the torso.', 'Letting elbows drift forward.', 'Rushing reps.']::text[], array['dumbbell_rear_delt_fly', 'cable_curl', 'dumbbell_biceps_curl']::text[], array[]::text[], array['cable_curl', 'dumbbell_biceps_curl']::text[], 3, '8-12', null, 75, array['elbow', 'wrist', 'back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Stand tall without leaning back.", "Control the return."]}'::jsonb, null),
  ('cable_curl', 'Cable curl', 'pull', 'biceps', array['biceps']::text[], array['forearms']::text[], 'isolation_pull', array['cable_machine']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Face a low cable holding a straight or EZ bar.
2. Keep elbows pinned and still.
3. Curl or move through a full comfortable range.
4. Lower slowly under control.', array['Face a low cable holding a straight or EZ bar.', 'Keep elbows pinned and still.', 'Curl or move through a full comfortable range.', 'Lower slowly under control.']::text[], array['Stand tall without leaning back.', 'Control the return.']::text[], '- Swinging the torso.
- Letting elbows drift forward.
- Rushing reps.', array['Swinging the torso.', 'Letting elbows drift forward.', 'Rushing reps.']::text[], array['dumbbell_biceps_curl', 'hammer_curl', 'barbell_curl']::text[], array['barbell_curl', 'dumbbell_rear_delt_fly']::text[], array[]::text[], 3, '10-15', null, 60, array['elbow']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Stand tall without leaning back.", "Control the return."]}'::jsonb, null),
  ('dead_hang', 'Dead hang', 'pull', 'forearms', array['forearms']::text[], array['back', 'shoulders']::text[], 'vertical_pull', array['pull_up_bar']::text[], array['home', 'gym']::text[], 'beginner', 'low', false, '1. Hang from a bar with straight arms and feet off the floor.
2. Start from a controlled hang or stretch.
3. Pull elbows down toward your ribs.
4. Lower slowly to the start.', array['Hang from a bar with straight arms and feet off the floor.', 'Start from a controlled hang or stretch.', 'Pull elbows down toward your ribs.', 'Lower slowly to the start.']::text[], array['Keep ribs down and avoid swinging.', 'Think elbows to pockets.']::text[], '- Kipping or swinging.
- Shrugging shoulders up.
- Dropping quickly from the top.', array['Kipping or swinging.', 'Shrugging shoulders up.', 'Dropping quickly from the top.']::text[], array['band_lat_pulldown', 'lat_pulldown', 'assisted_pull_up']::text[], array['assisted_pull_up', 'scapular_pull']::text[], array[]::text[], 3, null, 30, 60, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and avoid swinging.", "Think elbows to pockets."]}'::jsonb, null),
  ('scapular_pull', 'Scapular pull', 'pull', 'back', array['back']::text[], array['shoulders']::text[], 'vertical_pull', array['pull_up_bar']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Hang from a bar with straight arms.
2. Start from a controlled hang or stretch.
3. Pull elbows down toward your ribs.
4. Lower slowly to the start.', array['Hang from a bar with straight arms.', 'Start from a controlled hang or stretch.', 'Pull elbows down toward your ribs.', 'Lower slowly to the start.']::text[], array['Keep ribs down and avoid swinging.', 'Think elbows to pockets.']::text[], '- Kipping or swinging.
- Shrugging shoulders up.
- Dropping quickly from the top.', array['Kipping or swinging.', 'Shrugging shoulders up.', 'Dropping quickly from the top.']::text[], array['assisted_pull_up', 'band_lat_pulldown', 'chin_up']::text[], array['chin_up', 'pull_up']::text[], array['band_lat_pulldown', 'dead_hang']::text[], 3, '6-10', null, 75, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep ribs down and avoid swinging.", "Think elbows to pockets."]}'::jsonb, null),
  ('sit_to_stand', 'Sit-to-stand', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['hamstrings', 'core']::text[], 'squat', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Sit on the front half of a sturdy chair, feet flat under knees.
2. Brace your core and sit hips down between your heels.
3. Keep knees tracking over toes.
4. Drive through the whole foot to stand.', array['Sit on the front half of a sturdy chair, feet flat under knees.', 'Brace your core and sit hips down between your heels.', 'Keep knees tracking over toes.', 'Drive through the whole foot to stand.']::text[], array['Chest proud, heels down.', 'Knees follow toe direction.']::text[], '- Heels lifting.
- Knees collapsing inward.
- Rounding the back.', array['Heels lifting.', 'Knees collapsing inward.', 'Rounding the back.']::text[], array['bodyweight_squat', 'box_squat', 'goblet_squat']::text[], array['barbell_back_squat']::text[], array[]::text[], 2, '8-12', null, 60, array['knee']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest proud, heels down.", "Knees follow toe direction."]}'::jsonb, null),
  ('bodyweight_squat', 'Bodyweight squat', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['hamstrings', 'core']::text[], 'squat', array['bodyweight']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand with feet about shoulder width, toes slightly turned out.
2. Brace your core and sit hips down between your heels.
3. Keep knees tracking over toes.
4. Drive through the whole foot to stand.', array['Stand with feet about shoulder width, toes slightly turned out.', 'Brace your core and sit hips down between your heels.', 'Keep knees tracking over toes.', 'Drive through the whole foot to stand.']::text[], array['Chest proud, heels down.', 'Knees follow toe direction.']::text[], '- Heels lifting.
- Knees collapsing inward.
- Rounding the back.', array['Heels lifting.', 'Knees collapsing inward.', 'Rounding the back.']::text[], array['box_squat', 'goblet_squat', 'leg_press']::text[], array['barbell_back_squat']::text[], array[]::text[], 3, '10-15', null, 60, array['knee', 'back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest proud, heels down.", "Knees follow toe direction."]}'::jsonb, null),
  ('box_squat', 'Box squat', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['hamstrings']::text[], 'squat', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand in front of a chair or box with feet shoulder width.
2. Brace your core and sit hips down between your heels.
3. Keep knees tracking over toes.
4. Drive through the whole foot to stand.', array['Stand in front of a chair or box with feet shoulder width.', 'Brace your core and sit hips down between your heels.', 'Keep knees tracking over toes.', 'Drive through the whole foot to stand.']::text[], array['Chest proud, heels down.', 'Knees follow toe direction.']::text[], '- Heels lifting.
- Knees collapsing inward.
- Rounding the back.', array['Heels lifting.', 'Knees collapsing inward.', 'Rounding the back.']::text[], array['bodyweight_squat', 'goblet_squat', 'leg_press']::text[], array['barbell_back_squat']::text[], array[]::text[], 3, '8-12', null, 75, array['knee']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest proud, heels down.", "Knees follow toe direction."]}'::jsonb, null),
  ('goblet_squat', 'Goblet squat', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['core', 'hamstrings']::text[], 'squat', array['dumbbells']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Hold one dumbbell vertically at your chest.
2. Brace your core and sit hips down between your heels.
3. Keep knees tracking over toes.
4. Drive through the whole foot to stand.', array['Hold one dumbbell vertically at your chest.', 'Brace your core and sit hips down between your heels.', 'Keep knees tracking over toes.', 'Drive through the whole foot to stand.']::text[], array['Chest proud, heels down.', 'Knees follow toe direction.']::text[], '- Heels lifting.
- Knees collapsing inward.
- Rounding the back.', array['Heels lifting.', 'Knees collapsing inward.', 'Rounding the back.']::text[], array['bodyweight_squat', 'box_squat', 'leg_press']::text[], array['barbell_back_squat']::text[], array[]::text[], 3, '8-12', null, 90, array['knee', 'back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest proud, heels down.", "Knees follow toe direction."]}'::jsonb, null),
  ('barbell_back_squat', 'Barbell back squat', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['hamstrings', 'core']::text[], 'squat', array['barbell']::text[], array['gym']::text[], 'advanced', 'low', false, '1. Set the bar on your upper back in a rack with safety arms set.
2. Brace your core and sit hips down between your heels.
3. Keep knees tracking over toes.
4. Drive through the whole foot to stand.', array['Set the bar on your upper back in a rack with safety arms set.', 'Brace your core and sit hips down between your heels.', 'Keep knees tracking over toes.', 'Drive through the whole foot to stand.']::text[], array['Chest proud, heels down.', 'Knees follow toe direction.']::text[], '- Heels lifting.
- Knees collapsing inward.
- Rounding the back.', array['Heels lifting.', 'Knees collapsing inward.', 'Rounding the back.']::text[], array['bodyweight_squat', 'box_squat', 'goblet_squat']::text[], array[]::text[], array['bodyweight_squat', 'box_squat']::text[], 4, '4-8', null, 180, array['knee', 'back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest proud, heels down.", "Knees follow toe direction."]}'::jsonb, null),
  ('leg_press', 'Leg press', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['hamstrings']::text[], 'squat', array['leg_press_machine']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Sit in the leg press with feet flat on the platform, hip width.
2. Brace your core and sit hips down between your heels.
3. Keep knees tracking over toes.
4. Drive through the whole foot to stand.', array['Sit in the leg press with feet flat on the platform, hip width.', 'Brace your core and sit hips down between your heels.', 'Keep knees tracking over toes.', 'Drive through the whole foot to stand.']::text[], array['Chest proud, heels down.', 'Knees follow toe direction.']::text[], '- Heels lifting.
- Knees collapsing inward.
- Rounding the back.', array['Heels lifting.', 'Knees collapsing inward.', 'Rounding the back.']::text[], array['bodyweight_squat', 'box_squat', 'goblet_squat']::text[], array['barbell_back_squat']::text[], array[]::text[], 3, '8-12', null, 90, array['knee', 'back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest proud, heels down.", "Knees follow toe direction."]}'::jsonb, null),
  ('split_squat', 'Split squat', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['hamstrings', 'core']::text[], 'lunge', array['bodyweight']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Take a staggered stance, torso tall, hands on hips or support.
2. Step into position and lower under control.
3. Keep torso tall and front knee tracking over toes.
4. Push through the front foot to return.', array['Take a staggered stance, torso tall, hands on hips or support.', 'Step into position and lower under control.', 'Keep torso tall and front knee tracking over toes.', 'Push through the front foot to return.']::text[], array['Use support for balance if needed.', 'Whole front foot stays down.']::text[], '- Front knee collapsing inward.
- Pushing mainly off the back leg.
- Losing balance by rushing.', array['Front knee collapsing inward.', 'Pushing mainly off the back leg.', 'Losing balance by rushing.']::text[], array['dumbbell_reverse_lunge', 'lateral_lunge', 'walking_lunge']::text[], array[]::text[], array['reverse_lunge', 'step_up']::text[], 3, '8-10 each side', null, 75, array['knee', 'balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Use support for balance if needed.", "Whole front foot stays down."]}'::jsonb, null),
  ('reverse_lunge', 'Reverse lunge', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['hamstrings', 'core']::text[], 'lunge', array['bodyweight']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand tall, optionally holding a chair or wall for balance.
2. Step into position and lower under control.
3. Keep torso tall and front knee tracking over toes.
4. Push through the front foot to return.', array['Stand tall, optionally holding a chair or wall for balance.', 'Step into position and lower under control.', 'Keep torso tall and front knee tracking over toes.', 'Push through the front foot to return.']::text[], array['Use support for balance if needed.', 'Whole front foot stays down.']::text[], '- Front knee collapsing inward.
- Pushing mainly off the back leg.
- Losing balance by rushing.', array['Front knee collapsing inward.', 'Pushing mainly off the back leg.', 'Losing balance by rushing.']::text[], array['step_up', 'dumbbell_reverse_lunge', 'lateral_lunge']::text[], array['dumbbell_reverse_lunge', 'lateral_lunge']::text[], array[]::text[], 3, '8-10 each side', null, 75, array['knee', 'balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Use support for balance if needed.", "Whole front foot stays down."]}'::jsonb, null),
  ('dumbbell_reverse_lunge', 'Dumbbell reverse lunge', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['hamstrings', 'core']::text[], 'lunge', array['dumbbells']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Hold dumbbells by your sides and stand tall.
2. Step into position and lower under control.
3. Keep torso tall and front knee tracking over toes.
4. Push through the front foot to return.', array['Hold dumbbells by your sides and stand tall.', 'Step into position and lower under control.', 'Keep torso tall and front knee tracking over toes.', 'Push through the front foot to return.']::text[], array['Use support for balance if needed.', 'Whole front foot stays down.']::text[], '- Front knee collapsing inward.
- Pushing mainly off the back leg.
- Losing balance by rushing.', array['Front knee collapsing inward.', 'Pushing mainly off the back leg.', 'Losing balance by rushing.']::text[], array['lateral_lunge', 'split_squat', 'walking_lunge']::text[], array[]::text[], array['reverse_lunge', 'step_up']::text[], 3, '8-10 each side', null, 90, array['knee', 'balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Use support for balance if needed.", "Whole front foot stays down."]}'::jsonb, null),
  ('walking_lunge', 'Walking lunge', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['hamstrings', 'core']::text[], 'lunge', array['bodyweight']::text[], array['home', 'gym']::text[], 'intermediate', 'moderate', false, '1. Stand tall with clear space ahead of you.
2. Step into position and lower under control.
3. Keep torso tall and front knee tracking over toes.
4. Push through the front foot to return.', array['Stand tall with clear space ahead of you.', 'Step into position and lower under control.', 'Keep torso tall and front knee tracking over toes.', 'Push through the front foot to return.']::text[], array['Use support for balance if needed.', 'Whole front foot stays down.']::text[], '- Front knee collapsing inward.
- Pushing mainly off the back leg.
- Losing balance by rushing.', array['Front knee collapsing inward.', 'Pushing mainly off the back leg.', 'Losing balance by rushing.']::text[], array['dumbbell_reverse_lunge', 'lateral_lunge', 'split_squat']::text[], array[]::text[], array['reverse_lunge', 'step_up']::text[], 3, '10-16 total steps', null, 90, array['knee', 'balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Use support for balance if needed.", "Whole front foot stays down."]}'::jsonb, null),
  ('step_up', 'Step-up', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['hamstrings', 'calves']::text[], 'lunge', array['bodyweight', 'step']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Face a low sturdy step, optionally holding support.
2. Step into position and lower under control.
3. Keep torso tall and front knee tracking over toes.
4. Push through the front foot to return.', array['Face a low sturdy step, optionally holding support.', 'Step into position and lower under control.', 'Keep torso tall and front knee tracking over toes.', 'Push through the front foot to return.']::text[], array['Use support for balance if needed.', 'Whole front foot stays down.']::text[], '- Front knee collapsing inward.
- Pushing mainly off the back leg.
- Losing balance by rushing.', array['Front knee collapsing inward.', 'Pushing mainly off the back leg.', 'Losing balance by rushing.']::text[], array['reverse_lunge', 'dumbbell_reverse_lunge', 'lateral_lunge']::text[], array['dumbbell_reverse_lunge', 'lateral_lunge']::text[], array[]::text[], 3, '8-10 each side', null, 75, array['knee', 'balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Use support for balance if needed.", "Whole front foot stays down."]}'::jsonb, null),
  ('glute_bridge', 'Glute bridge', 'legs', 'glutes', array['glutes']::text[], array['hamstrings', 'core']::text[], 'hinge', array['bodyweight', 'yoga_mat']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Lie on your back, knees bent, feet flat near your glutes.
2. Push hips back with a flat back and soft knees.
3. Keep the load or hands close to your legs.
4. Squeeze glutes to stand tall.', array['Lie on your back, knees bent, feet flat near your glutes.', 'Push hips back with a flat back and soft knees.', 'Keep the load or hands close to your legs.', 'Squeeze glutes to stand tall.']::text[], array['Hinge, do not squat.', 'Neutral spine throughout.']::text[], '- Rounding the back.
- Bending knees too much.
- Hyperextending at the top.', array['Rounding the back.', 'Bending knees too much.', 'Hyperextending at the top.']::text[], array['dumbbell_romanian_deadlift', 'kettlebell_deadlift', 'band_good_morning']::text[], array['band_good_morning', 'dumbbell_hip_thrust']::text[], array[]::text[], 3, '10-15', null, 60, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Hinge, do not squat.", "Neutral spine throughout."]}'::jsonb, null),
  ('dumbbell_hip_thrust', 'Dumbbell hip thrust', 'legs', 'glutes', array['glutes']::text[], array['hamstrings']::text[], 'hinge', array['dumbbells', 'bench']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Sit with upper back against a bench, dumbbell across your hips.
2. Push hips back with a flat back and soft knees.
3. Keep the load or hands close to your legs.
4. Squeeze glutes to stand tall.', array['Sit with upper back against a bench, dumbbell across your hips.', 'Push hips back with a flat back and soft knees.', 'Keep the load or hands close to your legs.', 'Squeeze glutes to stand tall.']::text[], array['Hinge, do not squat.', 'Neutral spine throughout.']::text[], '- Rounding the back.
- Bending knees too much.
- Hyperextending at the top.', array['Rounding the back.', 'Bending knees too much.', 'Hyperextending at the top.']::text[], array['band_good_morning', 'supported_single_leg_deadlift', 'barbell_deadlift']::text[], array['barbell_deadlift']::text[], array['dumbbell_romanian_deadlift', 'glute_bridge']::text[], 3, '8-12', null, 90, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Hinge, do not squat.", "Neutral spine throughout."]}'::jsonb, null),
  ('dumbbell_romanian_deadlift', 'Dumbbell Romanian deadlift', 'legs', 'hamstrings', array['hamstrings', 'glutes']::text[], array['back']::text[], 'hinge', array['dumbbells']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Hold dumbbells in front of your thighs, knees soft.
2. Push hips back with a flat back and soft knees.
3. Keep the load or hands close to your legs.
4. Squeeze glutes to stand tall.', array['Hold dumbbells in front of your thighs, knees soft.', 'Push hips back with a flat back and soft knees.', 'Keep the load or hands close to your legs.', 'Squeeze glutes to stand tall.']::text[], array['Hinge, do not squat.', 'Neutral spine throughout.']::text[], '- Rounding the back.
- Bending knees too much.
- Hyperextending at the top.', array['Rounding the back.', 'Bending knees too much.', 'Hyperextending at the top.']::text[], array['glute_bridge', 'kettlebell_deadlift', 'band_good_morning']::text[], array['band_good_morning', 'dumbbell_hip_thrust']::text[], array[]::text[], 3, '8-12', null, 90, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Hinge, do not squat.", "Neutral spine throughout."]}'::jsonb, null),
  ('barbell_deadlift', 'Barbell deadlift', 'legs', 'glutes', array['glutes', 'hamstrings']::text[], array['back', 'forearms']::text[], 'hinge', array['barbell']::text[], array['gym']::text[], 'advanced', 'low', false, '1. Stand with the bar over mid-foot, grip outside your knees.
2. Push hips back with a flat back and soft knees.
3. Keep the load or hands close to your legs.
4. Squeeze glutes to stand tall.', array['Stand with the bar over mid-foot, grip outside your knees.', 'Push hips back with a flat back and soft knees.', 'Keep the load or hands close to your legs.', 'Squeeze glutes to stand tall.']::text[], array['Hinge, do not squat.', 'Neutral spine throughout.']::text[], '- Rounding the back.
- Bending knees too much.
- Hyperextending at the top.', array['Rounding the back.', 'Bending knees too much.', 'Hyperextending at the top.']::text[], array['band_good_morning', 'dumbbell_hip_thrust', 'supported_single_leg_deadlift']::text[], array[]::text[], array['band_good_morning', 'dumbbell_hip_thrust']::text[], 4, '3-6', null, 180, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Hinge, do not squat.", "Neutral spine throughout."]}'::jsonb, null),
  ('kettlebell_deadlift', 'Kettlebell deadlift', 'legs', 'glutes', array['glutes', 'hamstrings']::text[], array['back']::text[], 'hinge', array['kettlebell']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand with a kettlebell between your feet.
2. Push hips back with a flat back and soft knees.
3. Keep the load or hands close to your legs.
4. Squeeze glutes to stand tall.', array['Stand with a kettlebell between your feet.', 'Push hips back with a flat back and soft knees.', 'Keep the load or hands close to your legs.', 'Squeeze glutes to stand tall.']::text[], array['Hinge, do not squat.', 'Neutral spine throughout.']::text[], '- Rounding the back.
- Bending knees too much.
- Hyperextending at the top.', array['Rounding the back.', 'Bending knees too much.', 'Hyperextending at the top.']::text[], array['dumbbell_romanian_deadlift', 'glute_bridge', 'band_good_morning']::text[], array['band_good_morning', 'dumbbell_hip_thrust']::text[], array[]::text[], 3, '8-12', null, 90, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Hinge, do not squat.", "Neutral spine throughout."]}'::jsonb, null),
  ('hamstring_curl_machine', 'Hamstring curl machine', 'legs', 'hamstrings', array['hamstrings']::text[], array['calves']::text[], 'knee_flexion', array['hamstring_curl_machine']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Adjust the machine pad just above your heels.
2. Curl heels toward glutes smoothly.
3. Pause at peak contraction.
4. Return slowly.', array['Adjust the machine pad just above your heels.', 'Curl heels toward glutes smoothly.', 'Pause at peak contraction.', 'Return slowly.']::text[], array['Keep hips pressed into the pad.', 'Control the return.']::text[], '- Lifting hips off the pad.
- Using momentum.', array['Lifting hips off the pad.', 'Using momentum.']::text[], array[]::text[], array[]::text[], array[]::text[], 3, '10-15', null, 60, array['knee']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Keep hips pressed into the pad.", "Control the return."]}'::jsonb, null),
  ('leg_extension_machine', 'Leg extension machine', 'legs', 'quadriceps', array['quadriceps']::text[], array[]::text[], 'knee_extension', array['leg_extension_machine']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Sit with the pad resting on your lower shins.
2. Extend knees smoothly without kicking.
3. Pause at the top.
4. Lower slowly.', array['Sit with the pad resting on your lower shins.', 'Extend knees smoothly without kicking.', 'Pause at the top.', 'Lower slowly.']::text[], array['Align knee with the machine pivot.', 'Control both directions.']::text[], '- Using momentum.
- Letting the stack slam.', array['Using momentum.', 'Letting the stack slam.']::text[], array[]::text[], array[]::text[], array[]::text[], 3, '10-15', null, 60, array['knee']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Align knee with the machine pivot.", "Control both directions."]}'::jsonb, null),
  ('standing_calf_raise', 'Standing calf raise', 'legs', 'calves', array['calves']::text[], array[]::text[], 'calf_raise', array['bodyweight', 'wall']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand tall holding a wall or chair for balance.
2. Rise onto the balls of your feet as high as comfortable.
3. Pause at the top.
4. Lower slowly below the start if using a step.', array['Stand tall holding a wall or chair for balance.', 'Rise onto the balls of your feet as high as comfortable.', 'Pause at the top.', 'Lower slowly below the start if using a step.']::text[], array['Move straight up, not forward.', 'Full comfortable range.']::text[], '- Bouncing.
- Rolling ankles outward.', array['Bouncing.', 'Rolling ankles outward.']::text[], array['seated_calf_raise']::text[], array[]::text[], array[]::text[], 3, '12-20', null, 45, array['ankle', 'balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Move straight up, not forward.", "Full comfortable range."]}'::jsonb, null),
  ('seated_calf_raise', 'Seated calf raise', 'legs', 'calves', array['calves']::text[], array[]::text[], 'calf_raise', array['dumbbells', 'chair']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Sit tall with dumbbells resting on your thighs.
2. Rise onto the balls of your feet as high as comfortable.
3. Pause at the top.
4. Lower slowly below the start if using a step.', array['Sit tall with dumbbells resting on your thighs.', 'Rise onto the balls of your feet as high as comfortable.', 'Pause at the top.', 'Lower slowly below the start if using a step.']::text[], array['Move straight up, not forward.', 'Full comfortable range.']::text[], '- Bouncing.
- Rolling ankles outward.', array['Bouncing.', 'Rolling ankles outward.']::text[], array['standing_calf_raise']::text[], array[]::text[], array[]::text[], 3, '12-20', null, 45, array['ankle']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Move straight up, not forward.", "Full comfortable range."]}'::jsonb, null),
  ('wall_sit', 'Wall sit', 'legs', 'quadriceps', array['quadriceps']::text[], array['glutes']::text[], 'squat', array['bodyweight', 'wall']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand with your back flat against a wall.
2. Brace your core and sit hips down between your heels.
3. Keep knees tracking over toes.
4. Drive through the whole foot to stand.', array['Stand with your back flat against a wall.', 'Brace your core and sit hips down between your heels.', 'Keep knees tracking over toes.', 'Drive through the whole foot to stand.']::text[], array['Chest proud, heels down.', 'Knees follow toe direction.']::text[], '- Heels lifting.
- Knees collapsing inward.
- Rounding the back.', array['Heels lifting.', 'Knees collapsing inward.', 'Rounding the back.']::text[], array['bodyweight_squat', 'box_squat', 'goblet_squat']::text[], array['barbell_back_squat']::text[], array[]::text[], 3, null, 30, 60, array['knee']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest proud, heels down.", "Knees follow toe direction."]}'::jsonb, null),
  ('lateral_lunge', 'Lateral lunge', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['adductors']::text[], 'lunge', array['bodyweight']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Stand tall with feet together.
2. Step into position and lower under control.
3. Keep torso tall and front knee tracking over toes.
4. Push through the front foot to return.', array['Stand tall with feet together.', 'Step into position and lower under control.', 'Keep torso tall and front knee tracking over toes.', 'Push through the front foot to return.']::text[], array['Use support for balance if needed.', 'Whole front foot stays down.']::text[], '- Front knee collapsing inward.
- Pushing mainly off the back leg.
- Losing balance by rushing.', array['Front knee collapsing inward.', 'Pushing mainly off the back leg.', 'Losing balance by rushing.']::text[], array['dumbbell_reverse_lunge', 'split_squat', 'walking_lunge']::text[], array[]::text[], array['reverse_lunge', 'step_up']::text[], 3, '8-10 each side', null, 75, array['knee', 'hip']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Use support for balance if needed.", "Whole front foot stays down."]}'::jsonb, null),
  ('sumo_squat', 'Sumo squat', 'legs', 'quadriceps', array['quadriceps', 'glutes']::text[], array['adductors']::text[], 'squat', array['bodyweight']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Take a wide stance with toes turned out.
2. Brace your core and sit hips down between your heels.
3. Keep knees tracking over toes.
4. Drive through the whole foot to stand.', array['Take a wide stance with toes turned out.', 'Brace your core and sit hips down between your heels.', 'Keep knees tracking over toes.', 'Drive through the whole foot to stand.']::text[], array['Chest proud, heels down.', 'Knees follow toe direction.']::text[], '- Heels lifting.
- Knees collapsing inward.
- Rounding the back.', array['Heels lifting.', 'Knees collapsing inward.', 'Rounding the back.']::text[], array['bodyweight_squat', 'box_squat', 'goblet_squat']::text[], array['barbell_back_squat']::text[], array[]::text[], 3, '10-15', null, 60, array['knee', 'hip']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Chest proud, heels down.", "Knees follow toe direction."]}'::jsonb, null),
  ('band_good_morning', 'Band good morning', 'legs', 'hamstrings', array['hamstrings', 'glutes']::text[], array['back']::text[], 'hinge', array['resistance_band']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Loop a band under your feet and behind your neck/shoulders.
2. Push hips back with a flat back and soft knees.
3. Keep the load or hands close to your legs.
4. Squeeze glutes to stand tall.', array['Loop a band under your feet and behind your neck/shoulders.', 'Push hips back with a flat back and soft knees.', 'Keep the load or hands close to your legs.', 'Squeeze glutes to stand tall.']::text[], array['Hinge, do not squat.', 'Neutral spine throughout.']::text[], '- Rounding the back.
- Bending knees too much.
- Hyperextending at the top.', array['Rounding the back.', 'Bending knees too much.', 'Hyperextending at the top.']::text[], array['dumbbell_hip_thrust', 'supported_single_leg_deadlift', 'barbell_deadlift']::text[], array['barbell_deadlift']::text[], array['dumbbell_romanian_deadlift', 'glute_bridge']::text[], 3, '10-15', null, 75, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Hinge, do not squat.", "Neutral spine throughout."]}'::jsonb, null),
  ('dead_bug', 'Dead bug', 'core', 'core', array['core']::text[], array['hip_flexors']::text[], 'core_anti_extension', array['bodyweight', 'yoga_mat']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Lie on your back, arms up, hips and knees bent to 90 degrees.
2. Brace as if about to be poked in the stomach.
3. Move slowly while keeping ribs and pelvis steady.
4. Breathe steadily throughout.', array['Lie on your back, arms up, hips and knees bent to 90 degrees.', 'Brace as if about to be poked in the stomach.', 'Move slowly while keeping ribs and pelvis steady.', 'Breathe steadily throughout.']::text[], array['Neutral spine; no sagging.', 'Slow and controlled beats fast.']::text[], '- Holding your breath.
- Letting the lower back arch.
- Moving too quickly.', array['Holding your breath.', 'Letting the lower back arch.', 'Moving too quickly.']::text[], array['bird_dog', 'plank', 'mountain_climber']::text[], array['mountain_climber']::text[], array[]::text[], 3, '6-10 each side', null, 45, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Neutral spine; no sagging.", "Slow and controlled beats fast."]}'::jsonb, null),
  ('bird_dog', 'Bird dog', 'core', 'core', array['core']::text[], array['glutes', 'back']::text[], 'core_anti_extension', array['bodyweight', 'yoga_mat']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Start on hands and knees with a neutral spine.
2. Brace as if about to be poked in the stomach.
3. Move slowly while keeping ribs and pelvis steady.
4. Breathe steadily throughout.', array['Start on hands and knees with a neutral spine.', 'Brace as if about to be poked in the stomach.', 'Move slowly while keeping ribs and pelvis steady.', 'Breathe steadily throughout.']::text[], array['Neutral spine; no sagging.', 'Slow and controlled beats fast.']::text[], '- Holding your breath.
- Letting the lower back arch.
- Moving too quickly.', array['Holding your breath.', 'Letting the lower back arch.', 'Moving too quickly.']::text[], array['dead_bug', 'plank', 'mountain_climber']::text[], array['mountain_climber']::text[], array[]::text[], 3, '6-10 each side', null, 45, array['wrist', 'knee']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Neutral spine; no sagging.", "Slow and controlled beats fast."]}'::jsonb, null),
  ('plank', 'Plank', 'core', 'core', array['core']::text[], array['shoulders', 'glutes']::text[], 'core_anti_extension', array['bodyweight', 'yoga_mat']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Rest on forearms with elbows under shoulders.
2. Brace as if about to be poked in the stomach.
3. Move slowly while keeping ribs and pelvis steady.
4. Breathe steadily throughout.', array['Rest on forearms with elbows under shoulders.', 'Brace as if about to be poked in the stomach.', 'Move slowly while keeping ribs and pelvis steady.', 'Breathe steadily throughout.']::text[], array['Neutral spine; no sagging.', 'Slow and controlled beats fast.']::text[], '- Holding your breath.
- Letting the lower back arch.
- Moving too quickly.', array['Holding your breath.', 'Letting the lower back arch.', 'Moving too quickly.']::text[], array['bird_dog', 'dead_bug', 'mountain_climber']::text[], array['mountain_climber']::text[], array[]::text[], 3, null, 30, 45, array['shoulder', 'back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Neutral spine; no sagging.", "Slow and controlled beats fast."]}'::jsonb, null),
  ('side_plank', 'Side plank', 'core', 'core', array['core']::text[], array['shoulders', 'glutes']::text[], 'core_anti_rotation', array['bodyweight', 'yoga_mat']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Lie on one side propped on your forearm.
2. Brace your core and keep hips and shoulders square.
3. Move arms or body slowly against rotation.
4. Return with control.', array['Lie on one side propped on your forearm.', 'Brace your core and keep hips and shoulders square.', 'Move arms or body slowly against rotation.', 'Return with control.']::text[], array['Resist twisting.', 'Glutes squeezed.']::text[], '- Rotating hips or shoulders.
- Holding your breath.', array['Rotating hips or shoulders.', 'Holding your breath.']::text[], array['cable_woodchop', 'pallof_press']::text[], array[]::text[], array['pallof_press']::text[], 3, '20-40 seconds each side', null, 45, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Resist twisting.", "Glutes squeezed."]}'::jsonb, null),
  ('pallof_press', 'Pallof press', 'core', 'core', array['core']::text[], array['shoulders']::text[], 'core_anti_rotation', array['resistance_band']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Anchor a band at chest height and stand side-on to it.
2. Brace your core and keep hips and shoulders square.
3. Move arms or body slowly against rotation.
4. Return with control.', array['Anchor a band at chest height and stand side-on to it.', 'Brace your core and keep hips and shoulders square.', 'Move arms or body slowly against rotation.', 'Return with control.']::text[], array['Resist twisting.', 'Glutes squeezed.']::text[], '- Rotating hips or shoulders.
- Holding your breath.', array['Rotating hips or shoulders.', 'Holding your breath.']::text[], array['cable_woodchop', 'side_plank']::text[], array['cable_woodchop', 'side_plank']::text[], array[]::text[], 3, '8-12 each side', null, 45, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Resist twisting.", "Glutes squeezed."]}'::jsonb, null),
  ('cable_woodchop', 'Cable woodchop', 'core', 'core', array['core']::text[], array['shoulders']::text[], 'core_anti_rotation', array['cable_machine']::text[], array['gym']::text[], 'intermediate', 'low', false, '1. Set a cable high and stand side-on holding the handle.
2. Brace your core and keep hips and shoulders square.
3. Move arms or body slowly against rotation.
4. Return with control.', array['Set a cable high and stand side-on holding the handle.', 'Brace your core and keep hips and shoulders square.', 'Move arms or body slowly against rotation.', 'Return with control.']::text[], array['Resist twisting.', 'Glutes squeezed.']::text[], '- Rotating hips or shoulders.
- Holding your breath.', array['Rotating hips or shoulders.', 'Holding your breath.']::text[], array['side_plank', 'pallof_press']::text[], array[]::text[], array['pallof_press']::text[], 3, '8-12 each side', null, 60, array['back', 'shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Resist twisting.", "Glutes squeezed."]}'::jsonb, null),
  ('hanging_knee_raise', 'Hanging knee raise', 'core', 'core', array['core']::text[], array['hip_flexors', 'forearms']::text[], 'core_flexion', array['pull_up_bar']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Hang from a bar with straight arms.
2. Curl or lift using your trunk muscles.
3. Exhale as you contract.
4. Lower slowly.', array['Hang from a bar with straight arms.', 'Curl or lift using your trunk muscles.', 'Exhale as you contract.', 'Lower slowly.']::text[], array['Move with control, not momentum.', 'Neck relaxed.']::text[], '- Pulling on the neck.
- Swinging legs.', array['Pulling on the neck.', 'Swinging legs.']::text[], array['bicycle_crunch']::text[], array[]::text[], array[]::text[], 3, '8-12', null, 75, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Move with control, not momentum.", "Neck relaxed."]}'::jsonb, null),
  ('bicycle_crunch', 'Bicycle crunch', 'core', 'core', array['core']::text[], array['hip_flexors']::text[], 'core_flexion', array['bodyweight', 'yoga_mat']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Lie on your back with hands lightly behind your head.
2. Curl or lift using your trunk muscles.
3. Exhale as you contract.
4. Lower slowly.', array['Lie on your back with hands lightly behind your head.', 'Curl or lift using your trunk muscles.', 'Exhale as you contract.', 'Lower slowly.']::text[], array['Move with control, not momentum.', 'Neck relaxed.']::text[], '- Pulling on the neck.
- Swinging legs.', array['Pulling on the neck.', 'Swinging legs.']::text[], array['hanging_knee_raise']::text[], array[]::text[], array[]::text[], 3, '10-16 total', null, 45, array['neck', 'back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Move with control, not momentum.", "Neck relaxed."]}'::jsonb, null),
  ('mountain_climber', 'Mountain climber', 'core', 'core', array['core']::text[], array['shoulders', 'hip_flexors']::text[], 'core_anti_extension', array['bodyweight']::text[], array['home', 'gym']::text[], 'intermediate', 'moderate', false, '1. Start in a high plank position.
2. Brace as if about to be poked in the stomach.
3. Move slowly while keeping ribs and pelvis steady.
4. Breathe steadily throughout.', array['Start in a high plank position.', 'Brace as if about to be poked in the stomach.', 'Move slowly while keeping ribs and pelvis steady.', 'Breathe steadily throughout.']::text[], array['Neutral spine; no sagging.', 'Slow and controlled beats fast.']::text[], '- Holding your breath.
- Letting the lower back arch.
- Moving too quickly.', array['Holding your breath.', 'Letting the lower back arch.', 'Moving too quickly.']::text[], array['bird_dog', 'dead_bug', 'plank']::text[], array[]::text[], array['bird_dog', 'dead_bug']::text[], 3, '20-40 seconds', null, 60, array['wrist', 'shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Neutral spine; no sagging.", "Slow and controlled beats fast."]}'::jsonb, null),
  ('farmer_carry', 'Farmer carry', 'core', 'forearms', array['forearms', 'core']::text[], array['shoulders', 'glutes']::text[], 'carry', array['dumbbells']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Hold a dumbbell in each hand by your sides.
2. Stand tall, shoulders down, ribs stacked over pelvis.
3. Walk with short, controlled steps.
4. Set the weight down with a hip hinge.', array['Hold a dumbbell in each hand by your sides.', 'Stand tall, shoulders down, ribs stacked over pelvis.', 'Walk with short, controlled steps.', 'Set the weight down with a hip hinge.']::text[], array['Grip hard and stay tall.', 'Do not lean away from the load.']::text[], '- Shrugging or leaning.
- Rushing with poor posture.', array['Shrugging or leaning.', 'Rushing with poor posture.']::text[], array['suitcase_carry']::text[], array[]::text[], array[]::text[], 3, '30-45 seconds', null, 75, array['grip']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Grip hard and stay tall.", "Do not lean away from the load."]}'::jsonb, null),
  ('suitcase_carry', 'Suitcase carry', 'core', 'core', array['core', 'forearms']::text[], array['shoulders']::text[], 'carry', array['dumbbells']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Hold one dumbbell by your side like a suitcase.
2. Stand tall, shoulders down, ribs stacked over pelvis.
3. Walk with short, controlled steps.
4. Set the weight down with a hip hinge.', array['Hold one dumbbell by your side like a suitcase.', 'Stand tall, shoulders down, ribs stacked over pelvis.', 'Walk with short, controlled steps.', 'Set the weight down with a hip hinge.']::text[], array['Grip hard and stay tall.', 'Do not lean away from the load.']::text[], '- Shrugging or leaning.
- Rushing with poor posture.', array['Shrugging or leaning.', 'Rushing with poor posture.']::text[], array['farmer_carry']::text[], array[]::text[], array[]::text[], 3, '30 seconds each side', null, 60, array['back', 'grip']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Grip hard and stay tall.", "Do not lean away from the load."]}'::jsonb, null),
  ('brisk_walk', 'Brisk walk', 'cardio', 'cardiovascular', array['cardiovascular']::text[], array['legs']::text[], 'cardio_steady', array['bodyweight']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Walk on a flat, even surface at a pace where you can speak in short sentences.
2. Build intensity gradually over the first few minutes.
3. Keep a pace where breathing is elevated but controlled.
4. Cool down and stretch gently afterwards.', array['Walk on a flat, even surface at a pace where you can speak in short sentences.', 'Build intensity gradually over the first few minutes.', 'Keep a pace where breathing is elevated but controlled.', 'Cool down and stretch gently afterwards.']::text[], array['Use the talk test: short sentences should be possible.', 'Stop if dizzy or in pain.']::text[], '- Starting too hard.
- Ignoring pain or dizziness.
- Poor posture when fatigued.', array['Starting too hard.', 'Ignoring pain or dizziness.', 'Poor posture when fatigued.']::text[], array['elliptical', 'incline_treadmill_walk', 'marching_in_place']::text[], array[]::text[], array[]::text[], 1, null, 1200, 0, array['knee', 'ankle']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Use the talk test: short sentences should be possible.", "Stop if dizzy or in pain."]}'::jsonb, null),
  ('marching_in_place', 'Marching in place', 'cardio', 'cardiovascular', array['cardiovascular']::text[], array['legs', 'core']::text[], 'cardio_steady', array['bodyweight']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand tall near support if needed.
2. Build intensity gradually over the first few minutes.
3. Keep a pace where breathing is elevated but controlled.
4. Cool down and stretch gently afterwards.', array['Stand tall near support if needed.', 'Build intensity gradually over the first few minutes.', 'Keep a pace where breathing is elevated but controlled.', 'Cool down and stretch gently afterwards.']::text[], array['Use the talk test: short sentences should be possible.', 'Stop if dizzy or in pain.']::text[], '- Starting too hard.
- Ignoring pain or dizziness.
- Poor posture when fatigued.', array['Starting too hard.', 'Ignoring pain or dizziness.', 'Poor posture when fatigued.']::text[], array['brisk_walk', 'elliptical', 'incline_treadmill_walk']::text[], array[]::text[], array[]::text[], 3, null, 60, 45, array['balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Use the talk test: short sentences should be possible.", "Stop if dizzy or in pain."]}'::jsonb, null),
  ('stationary_cycle', 'Stationary cycle', 'cardio', 'cardiovascular', array['cardiovascular', 'quadriceps']::text[], array['glutes', 'calves']::text[], 'cardio_steady', array['stationary_cycle']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Adjust the seat so your knee stays slightly bent at the bottom.
2. Build intensity gradually over the first few minutes.
3. Keep a pace where breathing is elevated but controlled.
4. Cool down and stretch gently afterwards.', array['Adjust the seat so your knee stays slightly bent at the bottom.', 'Build intensity gradually over the first few minutes.', 'Keep a pace where breathing is elevated but controlled.', 'Cool down and stretch gently afterwards.']::text[], array['Use the talk test: short sentences should be possible.', 'Stop if dizzy or in pain.']::text[], '- Starting too hard.
- Ignoring pain or dizziness.
- Poor posture when fatigued.', array['Starting too hard.', 'Ignoring pain or dizziness.', 'Poor posture when fatigued.']::text[], array['brisk_walk', 'elliptical', 'incline_treadmill_walk']::text[], array[]::text[], array[]::text[], 1, null, 1200, 0, array['knee']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Use the talk test: short sentences should be possible.", "Stop if dizzy or in pain."]}'::jsonb, null),
  ('incline_treadmill_walk', 'Incline treadmill walk', 'cardio', 'cardiovascular', array['cardiovascular', 'glutes']::text[], array['calves']::text[], 'cardio_steady', array['treadmill']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Set a modest incline and a comfortable walking speed; hold rails only for balance.
2. Build intensity gradually over the first few minutes.
3. Keep a pace where breathing is elevated but controlled.
4. Cool down and stretch gently afterwards.', array['Set a modest incline and a comfortable walking speed; hold rails only for balance.', 'Build intensity gradually over the first few minutes.', 'Keep a pace where breathing is elevated but controlled.', 'Cool down and stretch gently afterwards.']::text[], array['Use the talk test: short sentences should be possible.', 'Stop if dizzy or in pain.']::text[], '- Starting too hard.
- Ignoring pain or dizziness.
- Poor posture when fatigued.', array['Starting too hard.', 'Ignoring pain or dizziness.', 'Poor posture when fatigued.']::text[], array['brisk_walk', 'elliptical', 'marching_in_place']::text[], array[]::text[], array[]::text[], 1, null, 1200, 0, array['knee', 'ankle']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Use the talk test: short sentences should be possible.", "Stop if dizzy or in pain."]}'::jsonb, null),
  ('elliptical', 'Elliptical trainer', 'cardio', 'cardiovascular', array['cardiovascular', 'legs']::text[], array['glutes']::text[], 'cardio_steady', array['elliptical']::text[], array['gym']::text[], 'beginner', 'low', true, '1. Step on and hold the handles lightly.
2. Build intensity gradually over the first few minutes.
3. Keep a pace where breathing is elevated but controlled.
4. Cool down and stretch gently afterwards.', array['Step on and hold the handles lightly.', 'Build intensity gradually over the first few minutes.', 'Keep a pace where breathing is elevated but controlled.', 'Cool down and stretch gently afterwards.']::text[], array['Use the talk test: short sentences should be possible.', 'Stop if dizzy or in pain.']::text[], '- Starting too hard.
- Ignoring pain or dizziness.
- Poor posture when fatigued.', array['Starting too hard.', 'Ignoring pain or dizziness.', 'Poor posture when fatigued.']::text[], array['brisk_walk', 'incline_treadmill_walk', 'marching_in_place']::text[], array[]::text[], array[]::text[], 1, null, 1200, 0, array['knee']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Use the talk test: short sentences should be possible.", "Stop if dizzy or in pain."]}'::jsonb, null),
  ('step_touch', 'Step touch', 'cardio', 'cardiovascular', array['cardiovascular']::text[], array['legs']::text[], 'cardio_interval', array['bodyweight']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand tall with space on both sides.
2. Work at a challenging but controlled effort for the interval.
3. Recover fully during rest periods.
4. Keep form crisp as fatigue builds.', array['Stand tall with space on both sides.', 'Work at a challenging but controlled effort for the interval.', 'Recover fully during rest periods.', 'Keep form crisp as fatigue builds.']::text[], array['Quality over speed.', 'Breathe rhythmically.']::text[], '- Going all-out in round one.
- Letting form collapse.
- Skipping recovery.', array['Going all-out in round one.', 'Letting form collapse.', 'Skipping recovery.']::text[], array['high_knees_low_impact', 'low_impact_jumping_jack', 'shadow_boxing']::text[], array['jumping_jack', 'modified_burpee']::text[], array[]::text[], 4, null, 40, 40, array['balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Quality over speed.", "Breathe rhythmically."]}'::jsonb, null),
  ('low_impact_jumping_jack', 'Low-impact jumping jack', 'cardio', 'cardiovascular', array['cardiovascular']::text[], array['legs', 'shoulders']::text[], 'cardio_interval', array['bodyweight']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand tall with arms by your sides.
2. Work at a challenging but controlled effort for the interval.
3. Recover fully during rest periods.
4. Keep form crisp as fatigue builds.', array['Stand tall with arms by your sides.', 'Work at a challenging but controlled effort for the interval.', 'Recover fully during rest periods.', 'Keep form crisp as fatigue builds.']::text[], array['Quality over speed.', 'Breathe rhythmically.']::text[], '- Going all-out in round one.
- Letting form collapse.
- Skipping recovery.', array['Going all-out in round one.', 'Letting form collapse.', 'Skipping recovery.']::text[], array['high_knees_low_impact', 'shadow_boxing', 'step_touch']::text[], array['jumping_jack', 'modified_burpee']::text[], array[]::text[], 4, null, 40, 40, array['shoulder', 'balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Quality over speed.", "Breathe rhythmically."]}'::jsonb, null),
  ('jumping_jack', 'Jumping jack', 'cardio', 'cardiovascular', array['cardiovascular']::text[], array['legs', 'shoulders']::text[], 'cardio_interval', array['bodyweight']::text[], array['home', 'gym']::text[], 'intermediate', 'high', false, '1. Stand tall with feet together and arms by your sides.
2. Work at a challenging but controlled effort for the interval.
3. Recover fully during rest periods.
4. Keep form crisp as fatigue builds.', array['Stand tall with feet together and arms by your sides.', 'Work at a challenging but controlled effort for the interval.', 'Recover fully during rest periods.', 'Keep form crisp as fatigue builds.']::text[], array['Quality over speed.', 'Breathe rhythmically.']::text[], '- Going all-out in round one.
- Letting form collapse.
- Skipping recovery.', array['Going all-out in round one.', 'Letting form collapse.', 'Skipping recovery.']::text[], array['modified_burpee', 'burpee', 'high_knees_low_impact']::text[], array['burpee']::text[], array['high_knees_low_impact', 'low_impact_jumping_jack']::text[], 4, null, 40, 40, array['knee', 'ankle', 'shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Quality over speed.", "Breathe rhythmically."]}'::jsonb, null),
  ('modified_burpee', 'Modified burpee', 'cardio', 'cardiovascular', array['cardiovascular', 'full_body']::text[], array['core']::text[], 'cardio_interval', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'intermediate', 'moderate', false, '1. Stand facing a sturdy chair or counter.
2. Work at a challenging but controlled effort for the interval.
3. Recover fully during rest periods.
4. Keep form crisp as fatigue builds.', array['Stand facing a sturdy chair or counter.', 'Work at a challenging but controlled effort for the interval.', 'Recover fully during rest periods.', 'Keep form crisp as fatigue builds.']::text[], array['Quality over speed.', 'Breathe rhythmically.']::text[], '- Going all-out in round one.
- Letting form collapse.
- Skipping recovery.', array['Going all-out in round one.', 'Letting form collapse.', 'Skipping recovery.']::text[], array['jumping_jack', 'burpee', 'high_knees_low_impact']::text[], array['burpee']::text[], array['high_knees_low_impact', 'low_impact_jumping_jack']::text[], 4, '6-10', null, 60, array['wrist', 'knee', 'back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Quality over speed.", "Breathe rhythmically."]}'::jsonb, null),
  ('burpee', 'Burpee', 'cardio', 'cardiovascular', array['cardiovascular', 'full_body']::text[], array['core']::text[], 'cardio_interval', array['bodyweight']::text[], array['home', 'gym']::text[], 'advanced', 'high', false, '1. Stand tall with clear floor space.
2. Work at a challenging but controlled effort for the interval.
3. Recover fully during rest periods.
4. Keep form crisp as fatigue builds.', array['Stand tall with clear floor space.', 'Work at a challenging but controlled effort for the interval.', 'Recover fully during rest periods.', 'Keep form crisp as fatigue builds.']::text[], array['Quality over speed.', 'Breathe rhythmically.']::text[], '- Going all-out in round one.
- Letting form collapse.
- Skipping recovery.', array['Going all-out in round one.', 'Letting form collapse.', 'Skipping recovery.']::text[], array['jumping_jack', 'modified_burpee', 'high_knees_low_impact']::text[], array[]::text[], array['jumping_jack', 'modified_burpee']::text[], 4, '6-12', null, 75, array['wrist', 'knee', 'back', 'shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Quality over speed.", "Breathe rhythmically."]}'::jsonb, null),
  ('high_knees_low_impact', 'Low-impact high knees', 'cardio', 'cardiovascular', array['cardiovascular']::text[], array['hip_flexors', 'core']::text[], 'cardio_interval', array['bodyweight']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand tall near support if needed.
2. Work at a challenging but controlled effort for the interval.
3. Recover fully during rest periods.
4. Keep form crisp as fatigue builds.', array['Stand tall near support if needed.', 'Work at a challenging but controlled effort for the interval.', 'Recover fully during rest periods.', 'Keep form crisp as fatigue builds.']::text[], array['Quality over speed.', 'Breathe rhythmically.']::text[], '- Going all-out in round one.
- Letting form collapse.
- Skipping recovery.', array['Going all-out in round one.', 'Letting form collapse.', 'Skipping recovery.']::text[], array['low_impact_jumping_jack', 'shadow_boxing', 'step_touch']::text[], array['jumping_jack', 'modified_burpee']::text[], array[]::text[], 4, null, 40, 40, array['knee', 'balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Quality over speed.", "Breathe rhythmically."]}'::jsonb, null),
  ('shadow_boxing', 'Shadow boxing', 'cardio', 'cardiovascular', array['cardiovascular', 'shoulders']::text[], array['core']::text[], 'cardio_interval', array['bodyweight']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand in a staggered stance with hands up.
2. Work at a challenging but controlled effort for the interval.
3. Recover fully during rest periods.
4. Keep form crisp as fatigue builds.', array['Stand in a staggered stance with hands up.', 'Work at a challenging but controlled effort for the interval.', 'Recover fully during rest periods.', 'Keep form crisp as fatigue builds.']::text[], array['Quality over speed.', 'Breathe rhythmically.']::text[], '- Going all-out in round one.
- Letting form collapse.
- Skipping recovery.', array['Going all-out in round one.', 'Letting form collapse.', 'Skipping recovery.']::text[], array['high_knees_low_impact', 'low_impact_jumping_jack', 'step_touch']::text[], array['jumping_jack', 'modified_burpee']::text[], array[]::text[], 4, null, 45, 45, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Quality over speed.", "Breathe rhythmically."]}'::jsonb, null),
  ('cat_cow', 'Cat-cow', 'mobility', 'spine', array['spine']::text[], array['core']::text[], 'mobility', array['bodyweight', 'yoga_mat']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Start on hands and knees.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Start on hands and knees.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['ankle_rocks', 'childs_pose', 'doorway_chest_stretch']::text[], array['hip_90_90']::text[], array[]::text[], 2, '6-10 slow reps', null, 30, array['wrist', 'knee']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('thoracic_open_book', 'Thoracic open book', 'mobility', 'upper_back', array['upper_back']::text[], array['shoulders']::text[], 'mobility', array['bodyweight', 'yoga_mat']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Lie on one side with knees bent and arms extended in front.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Lie on one side with knees bent and arms extended in front.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['ankle_rocks', 'cat_cow', 'childs_pose']::text[], array['hip_90_90']::text[], array[]::text[], 2, '6-8 each side', null, 30, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('shoulder_circles', 'Shoulder circles', 'mobility', 'shoulders', array['shoulders']::text[], array[]::text[], 'mobility', array['bodyweight']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand or sit tall with arms relaxed.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Stand or sit tall with arms relaxed.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['ankle_rocks', 'cat_cow', 'childs_pose']::text[], array['hip_90_90']::text[], array[]::text[], 2, '8-10 each direction', null, 20, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('wall_angels', 'Wall angels', 'mobility', 'shoulders', array['shoulders', 'upper_back']::text[], array[]::text[], 'mobility', array['bodyweight', 'wall']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand with your back, head and arms against a wall.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Stand with your back, head and arms against a wall.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['ankle_rocks', 'cat_cow', 'childs_pose']::text[], array['hip_90_90']::text[], array[]::text[], 2, '8-12', null, 30, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('hip_90_90', '90/90 hip switches', 'mobility', 'hips', array['hips']::text[], array['glutes']::text[], 'mobility', array['bodyweight', 'yoga_mat']::text[], array['home', 'gym']::text[], 'intermediate', 'low', false, '1. Sit with both knees bent at 90 degrees, one leg in front and one behind.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Sit with both knees bent at 90 degrees, one leg in front and one behind.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['ankle_rocks', 'cat_cow', 'childs_pose']::text[], array[]::text[], array['ankle_rocks', 'cat_cow']::text[], 2, '6-8 each side', null, 30, array['hip', 'knee']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('ankle_rocks', 'Ankle rocks', 'mobility', 'ankles', array['ankles']::text[], array['calves']::text[], 'mobility', array['bodyweight', 'wall']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Face a wall in a staggered stance, front heel down.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Face a wall in a staggered stance, front heel down.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['cat_cow', 'childs_pose', 'doorway_chest_stretch']::text[], array['hip_90_90']::text[], array[]::text[], 2, '8-10 each side', null, 20, array['ankle', 'knee']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('standing_calf_stretch', 'Standing calf stretch', 'mobility', 'calves', array['calves']::text[], array['ankles']::text[], 'mobility', array['bodyweight', 'wall']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Face a wall in a staggered stance with the back heel pressed down.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Face a wall in a staggered stance with the back heel pressed down.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['ankle_rocks', 'cat_cow', 'childs_pose']::text[], array['hip_90_90']::text[], array[]::text[], 2, '30 seconds each side', null, 20, array['ankle']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('hamstring_stretch', 'Standing hamstring stretch', 'mobility', 'hamstrings', array['hamstrings']::text[], array[]::text[], 'mobility', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Place one heel on the floor ahead of you, toes up, holding support.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Place one heel on the floor ahead of you, toes up, holding support.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['ankle_rocks', 'cat_cow', 'childs_pose']::text[], array['hip_90_90']::text[], array[]::text[], 2, '30 seconds each side', null, 20, array['back', 'hamstring']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('doorway_chest_stretch', 'Doorway chest stretch', 'mobility', 'chest', array['chest']::text[], array['shoulders']::text[], 'mobility', array['bodyweight', 'wall']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Place a forearm against a door frame or wall at shoulder height.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Place a forearm against a door frame or wall at shoulder height.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['ankle_rocks', 'cat_cow', 'childs_pose']::text[], array['hip_90_90']::text[], array[]::text[], 2, '30 seconds each side', null, 20, array['shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('childs_pose', 'Child’s pose', 'mobility', 'back', array['back', 'hips']::text[], array['shoulders']::text[], 'mobility', array['bodyweight', 'yoga_mat']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Kneel and sit your hips back toward your heels.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Kneel and sit your hips back toward your heels.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['ankle_rocks', 'cat_cow', 'doorway_chest_stretch']::text[], array['hip_90_90']::text[], array[]::text[], 2, null, 45, 20, array['knee', 'shoulder']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('neck_mobility', 'Gentle neck mobility', 'mobility', 'neck', array['neck']::text[], array['shoulders']::text[], 'mobility', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Sit tall with shoulders relaxed.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Sit tall with shoulders relaxed.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['ankle_rocks', 'cat_cow', 'childs_pose']::text[], array['hip_90_90']::text[], array[]::text[], 2, '5-6 each direction', null, 20, array['neck']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('seated_spinal_twist', 'Seated spinal twist', 'mobility', 'spine', array['spine']::text[], array['core']::text[], 'mobility', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Sit tall on a chair with feet flat.
2. Move slowly into a gentle stretch or range.
3. Breathe and relax; never force range.
4. Return to the start with control.', array['Sit tall on a chair with feet flat.', 'Move slowly into a gentle stretch or range.', 'Breathe and relax; never force range.', 'Return to the start with control.']::text[], array['Mild tension only, never sharp pain.', 'Slow breathing.']::text[], '- Forcing or bouncing into range.
- Holding your breath.', array['Forcing or bouncing into range.', 'Holding your breath.']::text[], array['ankle_rocks', 'cat_cow', 'childs_pose']::text[], array['hip_90_90']::text[], array[]::text[], 2, '20-30 seconds each side', null, 20, array['back']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Mild tension only, never sharp pain.", "Slow breathing."]}'::jsonb, null),
  ('single_leg_balance', 'Single-leg balance', 'balance', 'ankles', array['ankles', 'glutes']::text[], array['core']::text[], 'balance', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand beside a chair or counter you can hold.
2. Fix your gaze on a still point.
3. Stand tall and breathe steadily.
4. Use support whenever needed.', array['Stand beside a chair or counter you can hold.', 'Fix your gaze on a still point.', 'Stand tall and breathe steadily.', 'Use support whenever needed.']::text[], array['Small corrections through the foot are normal.', 'Safety first: keep support within reach.']::text[], '- Holding your breath.
- Practising away from support too soon.', array['Holding your breath.', 'Practising away from support too soon.']::text[], array['heel_toe_raises', 'tandem_stand', 'tandem_walk']::text[], array['clock_reach']::text[], array[]::text[], 3, '20-40 seconds each side', null, 30, array['balance', 'ankle']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Small corrections through the foot are normal.", "Safety first: keep support within reach."]}'::jsonb, null),
  ('tandem_stand', 'Tandem stand', 'balance', 'ankles', array['ankles']::text[], array['core']::text[], 'balance', array['bodyweight', 'wall']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand near a wall with one foot directly in front of the other, heel to toe.
2. Fix your gaze on a still point.
3. Stand tall and breathe steadily.
4. Use support whenever needed.', array['Stand near a wall with one foot directly in front of the other, heel to toe.', 'Fix your gaze on a still point.', 'Stand tall and breathe steadily.', 'Use support whenever needed.']::text[], array['Small corrections through the foot are normal.', 'Safety first: keep support within reach.']::text[], '- Holding your breath.
- Practising away from support too soon.', array['Holding your breath.', 'Practising away from support too soon.']::text[], array['heel_toe_raises', 'single_leg_balance', 'tandem_walk']::text[], array['clock_reach']::text[], array[]::text[], 3, '20-40 seconds each side', null, 30, array['balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Small corrections through the foot are normal.", "Safety first: keep support within reach."]}'::jsonb, null),
  ('tandem_walk', 'Tandem walk', 'balance', 'ankles', array['ankles', 'glutes']::text[], array['core']::text[], 'balance', array['bodyweight', 'wall']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Walk heel-to-toe along a wall or counter for support.
2. Fix your gaze on a still point.
3. Stand tall and breathe steadily.
4. Use support whenever needed.', array['Walk heel-to-toe along a wall or counter for support.', 'Fix your gaze on a still point.', 'Stand tall and breathe steadily.', 'Use support whenever needed.']::text[], array['Small corrections through the foot are normal.', 'Safety first: keep support within reach.']::text[], '- Holding your breath.
- Practising away from support too soon.', array['Holding your breath.', 'Practising away from support too soon.']::text[], array['heel_toe_raises', 'single_leg_balance', 'tandem_stand']::text[], array['clock_reach']::text[], array[]::text[], 3, '10-16 steps', null, 30, array['balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Small corrections through the foot are normal.", "Safety first: keep support within reach."]}'::jsonb, null),
  ('heel_toe_raises', 'Heel-toe raises', 'balance', 'calves', array['calves', 'ankles']::text[], array[]::text[], 'balance', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'beginner', 'low', true, '1. Stand holding a chair for balance.
2. Fix your gaze on a still point.
3. Stand tall and breathe steadily.
4. Use support whenever needed.', array['Stand holding a chair for balance.', 'Fix your gaze on a still point.', 'Stand tall and breathe steadily.', 'Use support whenever needed.']::text[], array['Small corrections through the foot are normal.', 'Safety first: keep support within reach.']::text[], '- Holding your breath.
- Practising away from support too soon.', array['Holding your breath.', 'Practising away from support too soon.']::text[], array['single_leg_balance', 'tandem_stand', 'tandem_walk']::text[], array['clock_reach']::text[], array[]::text[], 3, '10-15', null, 30, array['ankle', 'balance']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Small corrections through the foot are normal.", "Safety first: keep support within reach."]}'::jsonb, null),
  ('clock_reach', 'Clock reach balance', 'balance', 'glutes', array['glutes', 'ankles']::text[], array['core']::text[], 'balance', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'intermediate', 'low', true, '1. Stand on one leg beside support.
2. Fix your gaze on a still point.
3. Stand tall and breathe steadily.
4. Use support whenever needed.', array['Stand on one leg beside support.', 'Fix your gaze on a still point.', 'Stand tall and breathe steadily.', 'Use support whenever needed.']::text[], array['Small corrections through the foot are normal.', 'Safety first: keep support within reach.']::text[], '- Holding your breath.
- Practising away from support too soon.', array['Holding your breath.', 'Practising away from support too soon.']::text[], array['heel_toe_raises', 'single_leg_balance', 'tandem_stand']::text[], array[]::text[], array['heel_toe_raises', 'single_leg_balance']::text[], 3, '5 reaches each side', null, 30, array['balance', 'hip']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Small corrections through the foot are normal.", "Safety first: keep support within reach."]}'::jsonb, null),
  ('supported_single_leg_deadlift', 'Supported single-leg deadlift', 'balance', 'glutes', array['glutes', 'hamstrings']::text[], array['core', 'ankles']::text[], 'hinge', array['bodyweight', 'chair']::text[], array['home', 'gym']::text[], 'intermediate', 'low', true, '1. Stand beside a chair, holding it lightly with one hand.
2. Push hips back with a flat back and soft knees.
3. Keep the load or hands close to your legs.
4. Squeeze glutes to stand tall.', array['Stand beside a chair, holding it lightly with one hand.', 'Push hips back with a flat back and soft knees.', 'Keep the load or hands close to your legs.', 'Squeeze glutes to stand tall.']::text[], array['Hinge, do not squat.', 'Neutral spine throughout.']::text[], '- Rounding the back.
- Bending knees too much.
- Hyperextending at the top.', array['Rounding the back.', 'Bending knees too much.', 'Hyperextending at the top.']::text[], array['band_good_morning', 'dumbbell_hip_thrust', 'barbell_deadlift']::text[], array['barbell_deadlift']::text[], array['dumbbell_romanian_deadlift', 'glute_bridge']::text[], 3, '6-10 each side', null, 45, array['balance', 'back', 'hamstring']::text[], '{"type": "planned", "label": "Demonstration media planned", "media_url": null, "demo_cues": ["Hinge, do not squat.", "Neutral spine throughout."]}'::jsonb, null)
on conflict (slug) where slug is not null do update set
  name = excluded.name,
  category = excluded.category,
  primary_muscle_group = excluded.primary_muscle_group,
  primary_muscles = excluded.primary_muscles,
  secondary_muscle_groups = excluded.secondary_muscle_groups,
  movement_pattern = excluded.movement_pattern,
  equipment = excluded.equipment,
  locations = excluded.locations,
  difficulty = excluded.difficulty,
  impact_level = excluded.impact_level,
  older_adult_friendly = excluded.older_adult_friendly,
  instructions = excluded.instructions,
  instruction_steps = excluded.instruction_steps,
  form_cues = excluded.form_cues,
  common_mistakes = excluded.common_mistakes,
  common_mistake_list = excluded.common_mistake_list,
  alternatives = excluded.alternatives,
  progressions = excluded.progressions,
  regressions = excluded.regressions,
  default_sets = excluded.default_sets,
  default_reps = excluded.default_reps,
  default_duration_seconds = excluded.default_duration_seconds,
  rest_seconds = excluded.rest_seconds,
  caution_tags = excluded.caution_tags,
  demonstration = excluded.demonstration,
  media_url = excluded.media_url,
  updated_at = now();

-- Reference exercises remain authenticated-read-only. Saved workout plans
-- keep the Phase 1 owner-only policies based on auth.uid(); the frontend
-- stores the chosen plan in workout_plans.schedule (jsonb) best-effort.
alter table public.exercises enable row level security;
drop policy if exists "exercises_select_authenticated" on public.exercises;
create policy "exercises_select_authenticated"
  on public.exercises for select
  to authenticated
  using (true);
