-- ============================================================================
-- ATHLETIX PRO - Seed Data (Tamil Nadu Food Database + Exercise Library)
-- ============================================================================
-- Note: Nutritional values are based on IFCT 2017 (Indian Food Composition Tables)
-- and standard home-cooked Tamil Nadu portion estimates (marked via is_estimate).

WITH inserted_foods AS (
  INSERT INTO public.food_database (
    id, name, local_name_tamil, category, food_type, contains_dairy, contains_egg,
    serving_size, default_quantity, default_unit, cooking_method, approx_cost_inr,
    budget_tier, is_tamil_nadu_staple, nutrition_data_source, is_estimate
  ) VALUES
  -- BREAKFAST (VEG)
  (gen_random_uuid(), 'Idli (Steamed Rice & Urad)', 'இட்லி', 'BREAKFAST', 'VEG', false, false, '3 medium idlis (150g)', 3, 'pcs', 'Steamed', 20, 'ECONOMICAL', true, 'IFCT 2017 / NIN India', false),
  (gen_random_uuid(), 'Plain Dosa', 'தோசை', 'BREAKFAST', 'VEG', false, false, '2 medium dosas (140g)', 2, 'pcs', 'Tawa roasted', 25, 'ECONOMICAL', true, 'IFCT 2017 / NIN India', false),
  (gen_random_uuid(), 'Ragi Dosa (Finger Millet)', 'கேழ்வரகு தோசை', 'BREAKFAST', 'VEG', false, false, '2 medium dosas (140g)', 2, 'pcs', 'Tawa roasted', 22, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Ven Pongal', 'வெண் பொங்கல்', 'BREAKFAST', 'VEG', true, false, '1 bowl (200g)', 200, 'g', 'Pressure cooked with ghee', 35, 'MODERATE', true, 'IFCT 2017 (Home Estimate)', true),
  (gen_random_uuid(), 'Idiyappam (String Hoppers)', 'இடியாப்பம்', 'BREAKFAST', 'VEG', false, false, '3 pieces (150g)', 3, 'pcs', 'Steamed', 25, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Red Rice Puttu', 'சிவப்பு அரிசி புட்டு', 'BREAKFAST', 'VEG', false, false, '1 cup (150g)', 150, 'g', 'Steamed', 25, 'ECONOMICAL', true, 'IFCT 2017', true),
  (gen_random_uuid(), 'Rava Upma with Vegetables', 'ரவா உப்புமா', 'BREAKFAST', 'VEG', false, false, '1 bowl (180g)', 180, 'g', 'Pan sautéed', 22, 'ECONOMICAL', true, 'IFCT 2017', true),

  -- LUNCH & DINNER (VEG)
  (gen_random_uuid(), 'Steamed Parboiled Ponni Rice', 'புழுங்கல் அரிசி சாதம்', 'LUNCH', 'VEG', false, false, '1 cup cooked (150g)', 150, 'g', 'Boiled', 12, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Toor Dal Vegetable Sambar', 'காய்கறி சாம்பார்', 'LUNCH', 'VEG', false, false, '1 bowl (200ml)', 200, 'ml', 'Simmered', 18, 'ECONOMICAL', true, 'IFCT 2017', true),
  (gen_random_uuid(), 'Pepper Garlic Rasam', 'மிளகு ரசம்', 'LUNCH', 'VEG', false, false, '1 bowl (150ml)', 150, 'ml', 'Simmered', 10, 'ECONOMICAL', true, 'IFCT 2017', true),
  (gen_random_uuid(), 'Fresh Homemade Curd (Dahi)', 'தயிர்', 'LUNCH', 'VEG', true, false, '1 cup (150g)', 150, 'g', 'Cultured', 15, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Beans & Carrot Poriyal', 'பீன்ஸ் கேரட் பொரியல்', 'LUNCH', 'VEG', false, false, '1 cup (120g)', 120, 'g', 'Stir-fried with coconut', 18, 'ECONOMICAL', true, 'IFCT 2017', true),
  (gen_random_uuid(), 'Snake Gourd Chana Dal Kootu', 'புடலங்காய் கூட்டு', 'LUNCH', 'VEG', false, false, '1 cup (150g)', 150, 'g', 'Simmered', 20, 'ECONOMICAL', true, 'IFCT 2017', true),
  (gen_random_uuid(), 'Araikeerai / Spinach Stir-fry', 'அரைக்கீரை பொரியல்', 'LUNCH', 'VEG', false, false, '1 cup (120g)', 120, 'g', 'Sautéed', 15, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Foxtail Millet (Thinai) Rice', 'தினை சாதம்', 'DINNER', 'VEG', false, false, '1 cup cooked (150g)', 150, 'g', 'Boiled', 22, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Whole Wheat Chapati', 'சப்பாத்தி', 'DINNER', 'VEG', false, false, '2 medium chapatis (90g)', 2, 'pcs', 'Tawa roasted', 18, 'ECONOMICAL', true, 'IFCT 2017', false),

  -- SNACKS & VEG PROTEIN
  (gen_random_uuid(), 'Kabuli Channa Sundal', 'கொண்டைக்கடலை சுண்டல்', 'SNACK', 'VEG', false, false, '1 cup (120g)', 120, 'g', 'Boiled & tempered', 18, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Boiled Green Gram (Pachai Payaru)', 'பாசிப்பயறு சுண்டல்', 'PROTEIN', 'VEG', false, false, '1 cup (120g)', 120, 'g', 'Boiled', 16, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Black Channa (Kala Chana) Boiled', 'கருப்பு கொண்டைக்கடலை', 'PROTEIN', 'VEG', false, false, '1 cup (120g)', 120, 'g', 'Boiled', 18, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Roasted Groundnuts (Peanuts)', 'வறுத்த வேர்க்கடலை', 'SNACK', 'VEG', false, false, '1 handful (30g)', 30, 'g', 'Dry roasted', 10, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Yelakki / Robusta Banana', 'வாழைப்பழம்', 'SNACK', 'VEG', false, false, '1 medium banana (100g)', 1, 'pc', 'Raw', 8, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Toned Cow Milk (Warm)', 'பால்', 'BEVERAGE', 'VEG', true, false, '1 glass (250ml)', 250, 'ml', 'Boiled', 18, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Soya Chunks (Meal Maker) Curry', 'சோயா சங்க்ஸ்', 'PROTEIN', 'VEG', false, false, '50g dry weight cooked', 50, 'g', 'Boiled & sautéed', 20, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Fresh Paneer (Cottage Cheese)', 'பன்னீர்', 'PROTEIN', 'VEG', true, false, '100g', 100, 'g', 'Pan grilled', 55, 'MODERATE', false, 'IFCT 2017', false),

  -- EGG & NON-VEGETARIAN (TAMIL NADU AFFORDABLE)
  (gen_random_uuid(), 'Boiled Whole Eggs', 'வேகவைத்த முட்டை', 'PROTEIN', 'EGG', false, true, '2 large eggs (100g)', 2, 'eggs', 'Boiled', 16, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Egg Whites (Boiled)', 'முட்டை வெள்ளைக்கரு', 'PROTEIN', 'EGG', false, true, '4 egg whites (132g)', 4, 'whites', 'Boiled', 28, 'ECONOMICAL', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Tamil Style Onion Egg Omelette', 'முட்டை ஆம்லெட்', 'BREAKFAST', 'EGG', false, true, '2 eggs (115g)', 2, 'eggs', 'Pan fried (min oil)', 20, 'ECONOMICAL', true, 'IFCT 2017', true),
  (gen_random_uuid(), 'Egg Bhurji (Mutta Podimas)', 'முட்டை பொடிமாஸ்', 'PROTEIN', 'EGG', false, true, '2 eggs (120g)', 2, 'eggs', 'Pan scrambled', 22, 'ECONOMICAL', true, 'IFCT 2017', true),
  (gen_random_uuid(), 'Grilled Chicken Breast (Pepper)', 'சிக்கன் பிரெஸ்ட்', 'PROTEIN', 'NON_VEG', false, false, '150g cooked', 150, 'g', 'Pan grilled', 65, 'MODERATE', true, 'IFCT 2017', false),
  (gen_random_uuid(), 'Home-Style Tamil Chicken Curry', 'நாட்டுக்கோழி / சிக்கன் குழம்பு', 'LUNCH', 'NON_VEG', false, false, '1 bowl (150g chicken)', 150, 'g', 'Simmered', 65, 'MODERATE', true, 'IFCT 2017', true),
  (gen_random_uuid(), 'Sardines (Mathi Meen) Curry', 'மத்தி மீன் குழம்பு', 'LUNCH', 'NON_VEG', false, false, '150g fish portion', 150, 'g', 'Simmered', 45, 'ECONOMICAL', true, 'IFCT 2017', true),
  (gen_random_uuid(), 'Mackerel / Seer Fish (Pan Seared)', 'மீன் வறுவல் (குறைந்த எண்ணெய்)', 'DINNER', 'NON_VEG', false, false, '150g', 150, 'g', 'Tawa seared', 75, 'FLEXIBLE', true, 'IFCT 2017', true)
  RETURNING id, name
)
INSERT INTO public.food_nutrition (food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sodium_mg)
SELECT id,
  CASE name
    WHEN 'Idli (Steamed Rice & Urad)' THEN 195
    WHEN 'Plain Dosa' THEN 240
    WHEN 'Ragi Dosa (Finger Millet)' THEN 215
    WHEN 'Ven Pongal' THEN 310
    WHEN 'Idiyappam (String Hoppers)' THEN 210
    WHEN 'Red Rice Puttu' THEN 225
    WHEN 'Rava Upma with Vegetables' THEN 245
    WHEN 'Steamed Parboiled Ponni Rice' THEN 195
    WHEN 'Toor Dal Vegetable Sambar' THEN 130
    WHEN 'Pepper Garlic Rasam' THEN 45
    WHEN 'Fresh Homemade Curd (Dahi)' THEN 98
    WHEN 'Beans & Carrot Poriyal' THEN 105
    WHEN 'Snake Gourd Chana Dal Kootu' THEN 135
    WHEN 'Araikeerai / Spinach Stir-fry' THEN 75
    WHEN 'Foxtail Millet (Thinai) Rice' THEN 178
    WHEN 'Whole Wheat Chapati' THEN 210
    WHEN 'Kabuli Channa Sundal' THEN 185
    WHEN 'Boiled Green Gram (Pachai Payaru)' THEN 145
    WHEN 'Black Channa (Kala Chana) Boiled' THEN 175
    WHEN 'Roasted Groundnuts (Peanuts)' THEN 170
    WHEN 'Yelakki / Robusta Banana' THEN 95
    WHEN 'Toned Cow Milk (Warm)' THEN 145
    WHEN 'Soya Chunks (Meal Maker) Curry' THEN 172
    WHEN 'Fresh Paneer (Cottage Cheese)' THEN 265
    WHEN 'Boiled Whole Eggs' THEN 155
    WHEN 'Egg Whites (Boiled)' THEN 68
    WHEN 'Tamil Style Onion Egg Omelette' THEN 195
    WHEN 'Egg Bhurji (Mutta Podimas)' THEN 205
    WHEN 'Grilled Chicken Breast (Pepper)' THEN 248
    WHEN 'Home-Style Tamil Chicken Curry' THEN 285
    WHEN 'Sardines (Mathi Meen) Curry' THEN 235
    WHEN 'Mackerel / Seer Fish (Pan Seared)' THEN 245
    ELSE 150
  END,
  CASE name
    WHEN 'Idli (Steamed Rice & Urad)' THEN 6.2
    WHEN 'Plain Dosa' THEN 5.4
    WHEN 'Ragi Dosa (Finger Millet)' THEN 6.5
    WHEN 'Ven Pongal' THEN 8.5
    WHEN 'Idiyappam (String Hoppers)' THEN 4.2
    WHEN 'Red Rice Puttu' THEN 5.0
    WHEN 'Rava Upma with Vegetables' THEN 6.0
    WHEN 'Steamed Parboiled Ponni Rice' THEN 4.0
    WHEN 'Toor Dal Vegetable Sambar' THEN 5.8
    WHEN 'Pepper Garlic Rasam' THEN 1.2
    WHEN 'Fresh Homemade Curd (Dahi)' THEN 5.2
    WHEN 'Beans & Carrot Poriyal' THEN 2.8
    WHEN 'Snake Gourd Chana Dal Kootu' THEN 6.4
    WHEN 'Araikeerai / Spinach Stir-fry' THEN 3.6
    WHEN 'Foxtail Millet (Thinai) Rice' THEN 5.5
    WHEN 'Whole Wheat Chapati' THEN 6.8
    WHEN 'Kabuli Channa Sundal' THEN 9.8
    WHEN 'Boiled Green Gram (Pachai Payaru)' THEN 10.2
    WHEN 'Black Channa (Kala Chana) Boiled' THEN 9.5
    WHEN 'Roasted Groundnuts (Peanuts)' THEN 7.8
    WHEN 'Yelakki / Robusta Banana' THEN 1.1
    WHEN 'Toned Cow Milk (Warm)' THEN 8.0
    WHEN 'Soya Chunks (Meal Maker) Curry' THEN 26.0
    WHEN 'Fresh Paneer (Cottage Cheese)' THEN 18.3
    WHEN 'Boiled Whole Eggs' THEN 12.6
    WHEN 'Egg Whites (Boiled)' THEN 14.4
    WHEN 'Tamil Style Onion Egg Omelette' THEN 13.0
    WHEN 'Egg Bhurji (Mutta Podimas)' THEN 13.5
    WHEN 'Grilled Chicken Breast (Pepper)' THEN 46.5
    WHEN 'Home-Style Tamil Chicken Curry' THEN 32.0
    WHEN 'Sardines (Mathi Meen) Curry' THEN 26.0
    WHEN 'Mackerel / Seer Fish (Pan Seared)' THEN 30.0
    ELSE 5.0
  END,
  CASE name
    WHEN 'Idli (Steamed Rice & Urad)' THEN 39.0
    WHEN 'Plain Dosa' THEN 42.0
    WHEN 'Ragi Dosa (Finger Millet)' THEN 38.0
    WHEN 'Ven Pongal' THEN 44.0
    WHEN 'Idiyappam (String Hoppers)' THEN 45.0
    WHEN 'Red Rice Puttu' THEN 46.0
    WHEN 'Rava Upma with Vegetables' THEN 40.0
    WHEN 'Steamed Parboiled Ponni Rice' THEN 43.0
    WHEN 'Toor Dal Vegetable Sambar' THEN 18.5
    WHEN 'Pepper Garlic Rasam' THEN 7.0
    WHEN 'Fresh Homemade Curd (Dahi)' THEN 7.0
    WHEN 'Beans & Carrot Poriyal' THEN 12.0
    WHEN 'Snake Gourd Chana Dal Kootu' THEN 16.0
    WHEN 'Araikeerai / Spinach Stir-fry' THEN 6.5
    WHEN 'Foxtail Millet (Thinai) Rice' THEN 34.0
    WHEN 'Whole Wheat Chapati' THEN 41.0
    WHEN 'Kabuli Channa Sundal' THEN 28.0
    WHEN 'Boiled Green Gram (Pachai Payaru)' THEN 23.0
    WHEN 'Black Channa (Kala Chana) Boiled' THEN 27.0
    WHEN 'Roasted Groundnuts (Peanuts)' THEN 5.0
    WHEN 'Yelakki / Robusta Banana' THEN 22.8
    WHEN 'Toned Cow Milk (Warm)' THEN 12.0
    WHEN 'Soya Chunks (Meal Maker) Curry' THEN 16.5
    WHEN 'Fresh Paneer (Cottage Cheese)' THEN 3.4
    WHEN 'Boiled Whole Eggs' THEN 1.1
    WHEN 'Egg Whites (Boiled)' THEN 0.8
    WHEN 'Tamil Style Onion Egg Omelette' THEN 3.2
    WHEN 'Egg Bhurji (Mutta Podimas)' THEN 3.5
    WHEN 'Grilled Chicken Breast (Pepper)' THEN 0.5
    WHEN 'Home-Style Tamil Chicken Curry' THEN 6.0
    WHEN 'Sardines (Mathi Meen) Curry' THEN 3.0
    WHEN 'Mackerel / Seer Fish (Pan Seared)' THEN 1.5
    ELSE 20.0
  END,
  CASE name
    WHEN 'Idli (Steamed Rice & Urad)' THEN 0.8
    WHEN 'Plain Dosa' THEN 5.5
    WHEN 'Ragi Dosa (Finger Millet)' THEN 4.0
    WHEN 'Ven Pongal' THEN 10.5
    WHEN 'Idiyappam (String Hoppers)' THEN 1.0
    WHEN 'Red Rice Puttu' THEN 1.5
    WHEN 'Rava Upma with Vegetables' THEN 6.2
    WHEN 'Steamed Parboiled Ponni Rice' THEN 0.4
    WHEN 'Toor Dal Vegetable Sambar' THEN 3.2
    WHEN 'Pepper Garlic Rasam' THEN 1.2
    WHEN 'Fresh Homemade Curd (Dahi)' THEN 5.0
    WHEN 'Beans & Carrot Poriyal' THEN 5.0
    WHEN 'Snake Gourd Chana Dal Kootu' THEN 4.8
    WHEN 'Araikeerai / Spinach Stir-fry' THEN 3.8
    WHEN 'Foxtail Millet (Thinai) Rice' THEN 1.8
    WHEN 'Whole Wheat Chapati' THEN 2.0
    WHEN 'Kabuli Channa Sundal' THEN 3.5
    WHEN 'Boiled Green Gram (Pachai Payaru)' THEN 1.2
    WHEN 'Black Channa (Kala Chana) Boiled' THEN 2.8
    WHEN 'Roasted Groundnuts (Peanuts)' THEN 14.2
    WHEN 'Yelakki / Robusta Banana' THEN 0.3
    WHEN 'Toned Cow Milk (Warm)' THEN 7.5
    WHEN 'Soya Chunks (Meal Maker) Curry' THEN 0.5
    WHEN 'Fresh Paneer (Cottage Cheese)' THEN 20.8
    WHEN 'Boiled Whole Eggs' THEN 10.6
    WHEN 'Egg Whites (Boiled)' THEN 0.2
    WHEN 'Tamil Style Onion Egg Omelette' THEN 14.5
    WHEN 'Egg Bhurji (Mutta Podimas)' THEN 15.0
    WHEN 'Grilled Chicken Breast (Pepper)' THEN 5.4
    WHEN 'Home-Style Tamil Chicken Curry' THEN 14.5
    WHEN 'Sardines (Mathi Meen) Curry' THEN 13.0
    WHEN 'Mackerel / Seer Fish (Pan Seared)' THEN 12.5
    ELSE 2.0
  END,
  2.5,
  180
FROM inserted_foods;

-- ============================================================================
-- EXERCISE LIBRARY SEED
-- ============================================================================
INSERT INTO public.exercises (name, muscle_group, secondary_muscles, equipment, difficulty_level, instructions, default_sets, default_reps, default_rest_sec)
VALUES
-- CHEST
('Barbell Bench Press', 'CHEST', ARRAY['TRICEPS', 'SHOULDERS'], 'BARBELL', 'INTERMEDIATE', 'Retract scapulae, plant feet firmly, lower barbell to mid-chest with controlled 2-sec eccentric, press explosively.', 4, '6-10', 120),
('Incline Dumbbell Press', 'CHEST', ARRAY['SHOULDERS', 'TRICEPS'], 'DUMBBELL', 'INTERMEDIATE', 'Set bench to 30 degrees. Press dumbbells up and slightly inward without locking elbows.', 3, '8-12', 90),
('Dumbbell Chest Fly', 'CHEST', ARRAY['SHOULDERS'], 'DUMBBELL', 'BEGINNER', 'Maintain slight elbow bend, lower weights in a wide arc until chest stretch is felt, squeeze back up.', 3, '12-15', 60),
('Push-ups', 'CHEST', ARRAY['TRICEPS', 'CORE'], 'BODYWEIGHT', 'BEGINNER', 'Keep rigid plank posture, lower chest near floor with elbows at 45 degrees.', 3, '12-20', 60),
('Cable Crossover', 'CHEST', ARRAY['SHOULDERS'], 'CABLE', 'INTERMEDIATE', 'Step forward into staggered stance, bring handles together in front of lower chest with squeeze.', 3, '12-15', 60),

-- BACK
('Lat Pulldown', 'BACK', ARRAY['BICEPS'], 'CABLE', 'BEGINNER', 'Pull bar to upper chest by driving elbows down and back; avoid swinging torso.', 4, '8-12', 90),
('Seated Cable Row', 'BACK', ARRAY['BICEPS', 'SHOULDERS'], 'CABLE', 'BEGINNER', 'Keep spine neutral, pull handle toward lower ribs and squeeze shoulder blades together.', 3, '10-12', 90),
('Barbell Bent-Over Row', 'BACK', ARRAY['BICEPS', 'CORE'], 'BARBELL', 'ADVANCED', 'Hinge at hips to 45 degrees, brace core, pull barbell toward navel.', 4, '6-10', 120),
('Assisted Pull-ups', 'BACK', ARRAY['BICEPS'], 'MACHINE', 'BEGINNER', 'Full dead hang at bottom, pull chin over bar with controlled descent.', 3, '8-12', 90),
('Single-Arm Dumbbell Row', 'BACK', ARRAY['BICEPS'], 'DUMBBELL', 'INTERMEDIATE', 'Brace on bench, row dumbbell toward hip pocket keeping torso square.', 3, '10-12', 75),

-- SHOULDERS
('Dumbbell Shoulder Press', 'SHOULDERS', ARRAY['TRICEPS'], 'DUMBBELL', 'INTERMEDIATE', 'Press dumbbells overhead with core braced and ribcage down.', 4, '8-12', 90),
('Dumbbell Lateral Raises', 'SHOULDERS', ARRAY[]::TEXT[], 'DUMBBELL', 'BEGINNER', 'Raise dumbbells to shoulder height leading with elbows, controlled 2-sec lowering.', 4, '12-15', 60),
('Rear Delt Fly', 'SHOULDERS', ARRAY['BACK'], 'DUMBBELL', 'BEGINNER', 'Hinge forward and raise dumbbells out to the sides focusing on rear deltoids.', 3, '12-15', 60),
('Cable Face Pulls', 'SHOULDERS', ARRAY['BACK'], 'CABLE', 'BEGINNER', 'Pull rope attachment toward forehead while externally rotating shoulders.', 3, '15-20', 60),

-- BICEPS
('Dumbbell Bicep Curl', 'BICEPS', ARRAY[]::TEXT[], 'DUMBBELL', 'BEGINNER', 'Keep elbows pinned to sides, curl with supinated grip without swinging.', 3, '10-12', 60),
('Hammer Curl', 'BICEPS', ARRAY[]::TEXT[], 'DUMBBELL', 'BEGINNER', 'Neutral palms-in grip, curl dumbbells smoothly to target brachialis and biceps.', 3, '10-12', 60),
('Cable Curl', 'BICEPS', ARRAY[]::TEXT[], 'CABLE', 'BEGINNER', 'Constant tension through full range of motion; squeeze at top.', 3, '12-15', 60),
('Preacher Curl', 'BICEPS', ARRAY[]::TEXT[], 'MACHINE', 'INTERMEDIATE', 'Rest upper arms on pad, lower under control and curl without lifting elbows.', 3, '10-12', 60),

-- TRICEPS
('Cable Triceps Pushdown', 'TRICEPS', ARRAY[]::TEXT[], 'CABLE', 'BEGINNER', 'Keep elbows tucked at sides, extend forearms fully and squeeze triceps.', 3, '12-15', 60),
('Overhead Dumbbell Extension', 'TRICEPS', ARRAY[]::TEXT[], 'DUMBBELL', 'INTERMEDIATE', 'Lower dumbbell behind head for deep long-head stretch, extend overhead.', 3, '10-12', 60),
('Assisted Triceps Dips', 'TRICEPS', ARRAY['CHEST', 'SHOULDERS'], 'MACHINE', 'INTERMEDIATE', 'Keep torso upright to emphasize triceps, lower to 90-degree elbow bend.', 3, '8-12', 90),

-- LEGS
('Barbell Back Squat', 'LEGS', ARRAY['CORE'], 'BARBELL', 'INTERMEDIATE', 'Brace core, sit hips back and down until thighs are at least parallel, drive through mid-foot.', 4, '6-10', 150),
('Leg Press', 'LEGS', ARRAY[]::TEXT[], 'MACHINE', 'BEGINNER', 'Place feet shoulder-width, lower sled without lifting lower back off pad.', 4, '10-12', 120),
('Leg Extension', 'LEGS', ARRAY[]::TEXT[], 'MACHINE', 'BEGINNER', 'Extend knees smoothly and pause 1 second at top contraction.', 3, '12-15', 60),
('Seated Leg Curl', 'LEGS', ARRAY[]::TEXT[], 'MACHINE', 'BEGINNER', 'Curl pad toward glutes with controlled eccentric.', 3, '12-15', 60),
('Walking Dumbbell Lunges', 'LEGS', ARRAY['CORE'], 'DUMBBELL', 'INTERMEDIATE', 'Take controlled steps, lower back knee softly toward floor, drive through front heel.', 3, '10-12/leg', 90),
('Standing Calf Raises', 'LEGS', ARRAY[]::TEXT[], 'MACHINE', 'BEGINNER', 'Full stretch at bottom for 1 sec, press high onto balls of feet.', 4, '15-20', 45),

-- CORE
('Forearm Plank', 'CORE', ARRAY['SHOULDERS'], 'BODYWEIGHT', 'BEGINNER', 'Maintain straight line from head to heels, squeeze glutes and brace abs.', 3, '45-60s', 45),
('Cable / Floor Crunches', 'CORE', ARRAY[]::TEXT[], 'BODYWEIGHT', 'BEGINNER', 'Flex thoracic spine smoothly without pulling on the neck.', 3, '15-20', 45),
('Hanging / Captain Chair Leg Raises', 'CORE', ARRAY[]::TEXT[], 'BODYWEIGHT', 'INTERMEDIATE', 'Tilt pelvis upward at top to engage lower abs rather than hip flexors.', 3, '12-15', 60),
('Dead Bug', 'CORE', ARRAY[]::TEXT[], 'BODYWEIGHT', 'BEGINNER', 'Press lower back into floor while extending opposite arm and leg.', 3, '10/side', 45),

-- CARDIO
('Treadmill Incline Walk', 'CARDIO', ARRAY['LEGS'], 'MACHINE', 'BEGINNER', 'Brisk pace at 6-10% incline; maintain Zone 2 heart rate.', 1, '20-30 min', 0),
('Stationary Cycling', 'CARDIO', ARRAY['LEGS'], 'MACHINE', 'BEGINNER', 'Moderate resistance at 75-90 RPM.', 1, '20-30 min', 0),
('Brisk Outdoor Walking', 'CARDIO', ARRAY['LEGS'], 'BODYWEIGHT', 'BEGINNER', 'Steady brisk pace for active recovery and caloric expenditure.', 1, '30-45 min', 0),
('Elliptical Trainer', 'CARDIO', ARRAY['LEGS'], 'MACHINE', 'BEGINNER', 'Low-impact full-body steady-state cardio.', 1, '20-30 min', 0),
('Rowing Machine Intervals', 'CARDIO', ARRAY['BACK', 'LEGS', 'CORE'], 'MACHINE', 'INTERMEDIATE', 'Drive with legs first, lean slightly, pull handle to lower ribs.', 1, '15-20 min', 0);
