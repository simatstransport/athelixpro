-- ============================================================================
-- ATHLETIX PRO - South Indian Diet Management Upgrade (Migration 004)
-- ============================================================================

-- 1. Extend food_database with gram weights, piece weights, image_url & meal_categories
ALTER TABLE public.food_database
  ADD COLUMN IF NOT EXISTS serving_weight_g NUMERIC(7,2) NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS piece_weight_g NUMERIC(7,2),
  ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS meal_categories TEXT[] NOT NULL DEFAULT ARRAY['LUNCH']::TEXT[];

-- 2. Extend meal_food_items with exact gram quantity
ALTER TABLE public.meal_food_items
  ADD COLUMN IF NOT EXISTS quantity_grams NUMERIC(7,2);

-- 3. Update existing seeded items with accurate serving_weight_g & meal_categories
UPDATE public.food_database SET serving_weight_g = 150, piece_weight_g = 50, meal_categories = ARRAY['BREAKFAST','PRE_WORKOUT','DINNER'] WHERE name = 'Idli (Steamed Rice & Urad)';
UPDATE public.food_database SET serving_weight_g = 140, piece_weight_g = 70, meal_categories = ARRAY['BREAKFAST','PRE_WORKOUT','DINNER'] WHERE name = 'Plain Dosa';
UPDATE public.food_database SET serving_weight_g = 140, piece_weight_g = 70, meal_categories = ARRAY['BREAKFAST','DINNER'] WHERE name = 'Ragi Dosa (Finger Millet)';
UPDATE public.food_database SET serving_weight_g = 200, meal_categories = ARRAY['BREAKFAST'] WHERE name = 'Ven Pongal';
UPDATE public.food_database SET serving_weight_g = 150, piece_weight_g = 50, meal_categories = ARRAY['BREAKFAST','DINNER'] WHERE name = 'Idiyappam (String Hoppers)';
UPDATE public.food_database SET serving_weight_g = 150, meal_categories = ARRAY['BREAKFAST'] WHERE name = 'Red Rice Puttu';
UPDATE public.food_database SET serving_weight_g = 180, meal_categories = ARRAY['BREAKFAST','DINNER'] WHERE name = 'Rava Upma with Vegetables';
UPDATE public.food_database SET serving_weight_g = 100, piece_weight_g = 50, meal_categories = ARRAY['BREAKFAST','LUNCH','DINNER'] WHERE name = 'Boiled Whole Eggs';

-- 4. Helper function for idempotent food insertion
CREATE OR REPLACE FUNCTION pg_temp.seed_south_indian_food(
  p_name TEXT,
  p_tamil TEXT,
  p_cat TEXT,
  p_type TEXT,
  p_dairy BOOLEAN,
  p_egg BOOLEAN,
  p_serving TEXT,
  p_qty NUMERIC,
  p_unit TEXT,
  p_weight_g NUMERIC,
  p_piece_g NUMERIC,
  p_meal_cats TEXT[],
  p_method TEXT,
  p_cost NUMERIC,
  p_tier budget_tier_type,
  p_kcal NUMERIC,
  p_pro NUMERIC,
  p_carb NUMERIC,
  p_fat NUMERIC
) RETURNS VOID AS $$
DECLARE
  v_food_id UUID;
BEGIN
  IF EXISTS (SELECT 1 FROM public.food_database WHERE LOWER(name) = LOWER(p_name)) THEN
    RETURN;
  END IF;

  INSERT INTO public.food_database (
    name, local_name_tamil, category, food_type, contains_dairy, contains_egg,
    serving_size, default_quantity, default_unit, serving_weight_g, piece_weight_g,
    meal_categories, cooking_method, approx_cost_inr, budget_tier,
    is_tamil_nadu_staple, nutrition_data_source, is_estimate
  ) VALUES (
    p_name, p_tamil, p_cat, p_type, p_dairy, p_egg,
    p_serving, p_qty, p_unit, p_weight_g, p_piece_g,
    p_meal_cats, p_method, p_cost, p_tier,
    TRUE, 'IFCT 2017 / Standardized TN Recipe', TRUE
  ) RETURNING id INTO v_food_id;

  INSERT INTO public.food_nutrition (
    food_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, sodium_mg
  ) VALUES (
    v_food_id, p_kcal, p_pro, p_carb, p_fat, 2.0, 150
  );
END;
$$ LANGUAGE plpgsql;

-- 5. Seed Comprehensive South Indian Food Database across all 6 Meal Categories
-- BREAKFAST
SELECT pg_temp.seed_south_indian_food('Idli (1 piece)', 'இட்லி', 'BREAKFAST', 'VEG', false, false, '1 piece (50g)', 1, 'pc', 50, 50, ARRAY['BREAKFAST','PRE_WORKOUT','DINNER'], 'Steamed', 7, 'ECONOMICAL', 58, 2.0, 12.0, 0.3);
SELECT pg_temp.seed_south_indian_food('Rava Idli', 'ரவா இட்லி', 'BREAKFAST', 'VEG', true, false, '2 pieces (120g)', 2, 'pcs', 120, 60, ARRAY['BREAKFAST'], 'Steamed', 22, 'ECONOMICAL', 190, 4.8, 32.0, 4.5);
SELECT pg_temp.seed_south_indian_food('Plain Dosa (1 piece)', 'தோசை', 'BREAKFAST', 'VEG', false, false, '1 piece (80g)', 1, 'pc', 80, 80, ARRAY['BREAKFAST','PRE_WORKOUT','DINNER'], 'Tawa roasted', 12, 'ECONOMICAL', 130, 3.0, 23.0, 2.8);
SELECT pg_temp.seed_south_indian_food('Masala Dosa', 'மசாலா தோசை', 'BREAKFAST', 'VEG', false, false, '1 piece (160g)', 1, 'pc', 160, 160, ARRAY['BREAKFAST'], 'Tawa roasted with potato masala', 35, 'MODERATE', 295, 6.2, 46.0, 9.5);
SELECT pg_temp.seed_south_indian_food('Wheat Dosa', 'கோதுமை தோசை', 'BREAKFAST', 'VEG', false, false, '2 pieces (120g)', 2, 'pcs', 120, 60, ARRAY['BREAKFAST','DINNER'], 'Tawa roasted', 18, 'ECONOMICAL', 210, 6.8, 38.0, 3.2);
SELECT pg_temp.seed_south_indian_food('Pesarattu (Green Gram Dosa)', 'பெசரட்டு', 'BREAKFAST', 'VEG', false, false, '2 pieces (140g)', 2, 'pcs', 140, 70, ARRAY['BREAKFAST','DINNER'], 'Tawa roasted', 24, 'ECONOMICAL', 225, 11.2, 34.0, 4.5);
SELECT pg_temp.seed_south_indian_food('Rava Pongal', 'ரவா பொங்கல்', 'BREAKFAST', 'VEG', true, false, '1 bowl (180g)', 180, 'g', 180, NULL, ARRAY['BREAKFAST'], 'Simmered with ghee & pepper', 28, 'ECONOMICAL', 275, 6.5, 42.0, 8.5);
SELECT pg_temp.seed_south_indian_food('Aval Upma (Poha)', 'அவல் உப்புமா', 'BREAKFAST', 'VEG', false, false, '1 bowl (150g)', 150, 'g', 150, NULL, ARRAY['BREAKFAST','PRE_WORKOUT'], 'Pan sautéed', 18, 'ECONOMICAL', 215, 4.2, 40.0, 4.0);
SELECT pg_temp.seed_south_indian_food('Appam', 'ஆப்பம்', 'BREAKFAST', 'VEG', false, false, '2 pieces (120g)', 2, 'pcs', 120, 60, ARRAY['BREAKFAST','DINNER'], 'Fermented & steamed', 22, 'ECONOMICAL', 195, 3.8, 39.0, 2.2);
SELECT pg_temp.seed_south_indian_food('Adai (Mixed Lentil Dosa)', 'அடை', 'BREAKFAST', 'VEG', false, false, '2 pieces (150g)', 2, 'pcs', 150, 75, ARRAY['BREAKFAST','DINNER'], 'Tawa roasted', 26, 'ECONOMICAL', 265, 12.5, 39.0, 6.0);
SELECT pg_temp.seed_south_indian_food('Poori (Wheat)', 'பூரி', 'BREAKFAST', 'VEG', false, false, '2 pieces (90g)', 2, 'pcs', 90, 45, ARRAY['BREAKFAST'], 'Deep fried', 22, 'ECONOMICAL', 270, 5.5, 34.0, 12.5);

-- MID-MORNING
SELECT pg_temp.seed_south_indian_food('Banana (100g)', 'வாழைப்பழம்', 'SNACK', 'VEG', false, false, '100g (1 medium)', 100, 'g', 100, 100, ARRAY['MID_MORNING','EVENING_SNACK','PRE_WORKOUT'], 'Raw', 8, 'ECONOMICAL', 89, 1.1, 22.8, 0.3);
SELECT pg_temp.seed_south_indian_food('Apple', 'ஆப்பிள்', 'SNACK', 'VEG', false, false, '150g (1 medium)', 150, 'g', 150, 150, ARRAY['MID_MORNING'], 'Raw', 30, 'MODERATE', 78, 0.4, 20.7, 0.3);
SELECT pg_temp.seed_south_indian_food('Papaya', 'பப்பாளி', 'SNACK', 'VEG', false, false, '150g bowl', 150, 'g', 150, NULL, ARRAY['MID_MORNING'], 'Fresh cut', 15, 'ECONOMICAL', 65, 0.7, 16.2, 0.4);
SELECT pg_temp.seed_south_indian_food('Guava (Koyya)', 'கொய்யாப்பழம்', 'SNACK', 'VEG', false, false, '150g (1 fruit)', 150, 'g', 150, 150, ARRAY['MID_MORNING'], 'Raw', 15, 'ECONOMICAL', 102, 3.8, 21.5, 1.4);
SELECT pg_temp.seed_south_indian_food('Orange (Sathukudi)', 'ஆரஞ்சு', 'SNACK', 'VEG', false, false, '150g (1 fruit)', 150, 'g', 150, 150, ARRAY['MID_MORNING'], 'Raw', 20, 'ECONOMICAL', 71, 1.4, 17.6, 0.2);
SELECT pg_temp.seed_south_indian_food('Watermelon', 'தர்பூசணி', 'SNACK', 'VEG', false, false, '200g bowl', 200, 'g', 200, NULL, ARRAY['MID_MORNING'], 'Fresh cut', 15, 'ECONOMICAL', 60, 1.2, 15.1, 0.3);
SELECT pg_temp.seed_south_indian_food('Dates (Dry)', 'பேரீச்சம்பழம்', 'SNACK', 'VEG', false, false, '30g (4 dates)', 30, 'g', 30, 7.5, ARRAY['MID_MORNING','PRE_WORKOUT'], 'Whole', 18, 'ECONOMICAL', 84, 0.7, 22.5, 0.1);
SELECT pg_temp.seed_south_indian_food('Boiled Peanuts', 'வேகவைத்த வேர்க்கடலை', 'SNACK', 'VEG', false, false, '100g', 100, 'g', 100, NULL, ARRAY['MID_MORNING','EVENING_SNACK'], 'Boiled', 20, 'ECONOMICAL', 318, 13.5, 21.3, 22.0);
SELECT pg_temp.seed_south_indian_food('Buttermilk (Neer Mor)', 'நீர் மோர்', 'BEVERAGE', 'VEG', true, false, '250ml glass', 250, 'ml', 250, NULL, ARRAY['MID_MORNING','LUNCH'], 'Spiced cultured', 10, 'ECONOMICAL', 42, 2.2, 3.5, 1.8);

-- LUNCH & DINNER
SELECT pg_temp.seed_south_indian_food('Cooked White Rice', 'வெள்ளை சாதம்', 'LUNCH', 'VEG', false, false, '100g cooked', 100, 'g', 100, NULL, ARRAY['LUNCH','DINNER'], 'Boiled', 8, 'ECONOMICAL', 130, 2.7, 28.2, 0.3);
SELECT pg_temp.seed_south_indian_food('Cooked Brown Rice', 'பழுப்பு அரிசி சாதம்', 'LUNCH', 'VEG', false, false, '100g cooked', 100, 'g', 100, NULL, ARRAY['LUNCH','DINNER'], 'Boiled', 14, 'ECONOMICAL', 112, 2.6, 23.5, 0.9);
SELECT pg_temp.seed_south_indian_food('Hand-Pounded Rice', 'கைக்குத்தல் அரிசி', 'LUNCH', 'VEG', false, false, '100g cooked', 100, 'g', 100, NULL, ARRAY['LUNCH','DINNER'], 'Boiled', 15, 'ECONOMICAL', 118, 2.8, 24.5, 0.8);
SELECT pg_temp.seed_south_indian_food('Red Rice (Mapillai Samba / Matta)', 'சிவப்பு அரிசி சாதம்', 'LUNCH', 'VEG', false, false, '100g cooked', 100, 'g', 100, NULL, ARRAY['LUNCH','DINNER'], 'Boiled', 16, 'ECONOMICAL', 120, 2.9, 25.0, 0.9);
SELECT pg_temp.seed_south_indian_food('Curd Rice (Thayir Sadam)', 'தயிர் சாதம்', 'LUNCH', 'VEG', true, false, '200g bowl', 200, 'g', 200, NULL, ARRAY['LUNCH'], 'Tempered rice & curd', 25, 'ECONOMICAL', 240, 6.5, 38.0, 6.5);
SELECT pg_temp.seed_south_indian_food('Lemon Rice (Elumichai Sadam)', 'எலுமிச்சை சாதம்', 'LUNCH', 'VEG', false, false, '200g bowl', 200, 'g', 200, NULL, ARRAY['LUNCH'], 'Tempered rice', 22, 'ECONOMICAL', 295, 5.2, 49.0, 8.5);
SELECT pg_temp.seed_south_indian_food('Tomato Rice (Thakkali Sadam)', 'தக்காளி சாதம்', 'LUNCH', 'VEG', false, false, '200g bowl', 200, 'g', 200, NULL, ARRAY['LUNCH'], 'Spiced tomato rice', 25, 'ECONOMICAL', 285, 5.5, 48.0, 7.5);
SELECT pg_temp.seed_south_indian_food('Tamarind Rice (Puliyodarai)', 'புளியோதரை', 'LUNCH', 'VEG', false, false, '200g bowl', 200, 'g', 200, NULL, ARRAY['LUNCH'], 'Tempered tamarind rice', 24, 'ECONOMICAL', 310, 5.8, 51.0, 9.2);
SELECT pg_temp.seed_south_indian_food('Coconut Rice (Thengai Sadam)', 'தேங்காய் சாதம்', 'LUNCH', 'VEG', false, false, '200g bowl', 200, 'g', 200, NULL, ARRAY['LUNCH'], 'Tempered coconut rice', 26, 'ECONOMICAL', 340, 5.2, 46.0, 14.5);
SELECT pg_temp.seed_south_indian_food('Vegetable Biryani', 'வெஜ் பிரியாணி', 'LUNCH', 'VEG', false, false, '250g plate', 250, 'g', 250, NULL, ARRAY['LUNCH'], 'Dum cooked with spices', 45, 'MODERATE', 345, 7.5, 54.0, 10.5);
SELECT pg_temp.seed_south_indian_food('Chicken Biryani (Tamil Style)', 'சிக்கன் பிரியாணி', 'LUNCH', 'NON_VEG', false, false, '300g plate', 300, 'g', 300, NULL, ARRAY['LUNCH'], 'Dum cooked chicken & rice', 90, 'FLEXIBLE', 485, 28.0, 52.0, 17.5);
SELECT pg_temp.seed_south_indian_food('Egg Curry (2 eggs)', 'முட்டை குழம்பு', 'LUNCH', 'EGG', false, true, '200g bowl', 200, 'g', 200, NULL, ARRAY['LUNCH','DINNER'], 'Simmered gravy', 32, 'ECONOMICAL', 235, 14.2, 8.5, 16.0);
SELECT pg_temp.seed_south_indian_food('Fish Fry (Tawa Seared)', 'மீன் வறுவல்', 'LUNCH', 'NON_VEG', false, false, '120g piece', 120, 'g', 120, 120, ARRAY['LUNCH','DINNER'], 'Shallow tawa fry', 60, 'MODERATE', 225, 24.0, 3.0, 12.5);
SELECT pg_temp.seed_south_indian_food('Potato Poriyal', 'உருளைக்கிழங்கு பொரியல்', 'LUNCH', 'VEG', false, false, '100g serving', 100, 'g', 100, NULL, ARRAY['LUNCH','DINNER'], 'Stir-fried', 14, 'ECONOMICAL', 125, 2.2, 20.5, 3.8);
SELECT pg_temp.seed_south_indian_food('Avial (Mixed Veg Coconut)', 'அவியல்', 'LUNCH', 'VEG', true, false, '150g bowl', 150, 'g', 150, NULL, ARRAY['LUNCH'], 'Simmered with coconut & curd', 24, 'ECONOMICAL', 145, 3.5, 14.0, 8.5);
SELECT pg_temp.seed_south_indian_food('Vegetable Kurma', 'வெஜ் குருமா', 'DINNER', 'VEG', false, false, '180g bowl', 180, 'g', 180, NULL, ARRAY['DINNER'], 'Simmered coconut gravy', 28, 'ECONOMICAL', 195, 4.5, 18.0, 11.5);
SELECT pg_temp.seed_south_indian_food('Toor / Moong Dal Tadka', 'பருப்பு', 'DINNER', 'VEG', false, false, '150g bowl', 150, 'g', 150, NULL, ARRAY['LUNCH','DINNER'], 'Boiled & tempered', 18, 'ECONOMICAL', 165, 9.2, 23.0, 3.8);
SELECT pg_temp.seed_south_indian_food('Cooked Chicken Breast (100g)', 'வேகவைத்த சிக்கன் பிரெஸ்ட்', 'PROTEIN', 'NON_VEG', false, false, '100g cooked', 100, 'g', 100, NULL, ARRAY['LUNCH','DINNER'], 'Grilled / boiled', 45, 'MODERATE', 165, 31.0, 0.0, 3.6);
SELECT pg_temp.seed_south_indian_food('Boiled Egg (1 piece)', 'வேகவைத்த முட்டை', 'PROTEIN', 'EGG', false, true, '1 piece (50g)', 1, 'pc', 50, 50, ARRAY['BREAKFAST','LUNCH','DINNER'], 'Boiled', 8, 'ECONOMICAL', 78, 6.3, 0.6, 5.3);

-- EVENING SNACKS & PRE-WORKOUT
SELECT pg_temp.seed_south_indian_food('Boiled Sweet Corn', 'வேகவைத்த சோளம்', 'SNACK', 'VEG', false, false, '100g cup', 100, 'g', 100, NULL, ARRAY['EVENING_SNACK'], 'Boiled', 18, 'ECONOMICAL', 96, 3.4, 21.0, 1.5);
SELECT pg_temp.seed_south_indian_food('Boiled Sweet Potato', 'சர்க்கரைவள்ளிக் கிழங்கு', 'SNACK', 'VEG', false, false, '100g', 100, 'g', 100, NULL, ARRAY['EVENING_SNACK','PRE_WORKOUT'], 'Boiled', 15, 'ECONOMICAL', 86, 1.6, 20.1, 0.1);
SELECT pg_temp.seed_south_indian_food('Roasted Bengal Gram (Pottukadalai)', 'பொட்டுக்கடலை', 'SNACK', 'VEG', false, false, '50g', 50, 'g', 50, NULL, ARRAY['EVENING_SNACK'], 'Dry roasted', 12, 'ECONOMICAL', 185, 11.2, 29.0, 2.6);
SELECT pg_temp.seed_south_indian_food('Mixed Sprouts (Moong & Chana)', 'முளைகட்டிய பயறு', 'SNACK', 'VEG', false, false, '100g bowl', 100, 'g', 100, NULL, ARRAY['MID_MORNING','EVENING_SNACK'], 'Steamed / raw', 16, 'ECONOMICAL', 105, 8.5, 17.5, 0.6);
SELECT pg_temp.seed_south_indian_food('Ragi Koozh (Millet Porridge)', 'ராகி கூழ்', 'BEVERAGE', 'VEG', true, false, '250ml glass', 250, 'ml', 250, NULL, ARRAY['MID_MORNING','EVENING_SNACK'], 'Fermented millet & buttermilk', 15, 'ECONOMICAL', 135, 4.2, 25.0, 1.8);
SELECT pg_temp.seed_south_indian_food('Boiled Chickpeas (100g)', 'வேகவைத்த கொண்டைக்கடலை', 'PROTEIN', 'VEG', false, false, '100g', 100, 'g', 100, NULL, ARRAY['MID_MORNING','EVENING_SNACK'], 'Boiled', 16, 'ECONOMICAL', 164, 8.9, 27.4, 2.6);
SELECT pg_temp.seed_south_indian_food('Cooked Oats (100g)', 'ஓட்ஸ்', 'BREAKFAST', 'VEG', false, false, '100g cooked', 100, 'g', 100, NULL, ARRAY['BREAKFAST','PRE_WORKOUT'], 'Boiled in water', 15, 'ECONOMICAL', 71, 2.5, 12.0, 1.5);
SELECT pg_temp.seed_south_indian_food('Whole Wheat Bread (2 slices)', 'பிரட்', 'SNACK', 'VEG', false, false, '2 slices (60g)', 2, 'slices', 60, 30, ARRAY['PRE_WORKOUT'], 'Toasted', 12, 'ECONOMICAL', 148, 5.4, 27.0, 2.0);
SELECT pg_temp.seed_south_indian_food('Peanut Butter (Natural)', 'பீநட் பட்டர்', 'PROTEIN', 'VEG', false, false, '16g (1 tbsp)', 16, 'g', 16, NULL, ARRAY['PRE_WORKOUT'], 'Spread', 12, 'ECONOMICAL', 94, 4.0, 3.2, 8.0);
SELECT pg_temp.seed_south_indian_food('Boiled Potatoes', 'வேகவைத்த உருளைக்கிழங்கு', 'SNACK', 'VEG', false, false, '100g', 100, 'g', 100, NULL, ARRAY['PRE_WORKOUT'], 'Boiled', 10, 'ECONOMICAL', 87, 1.9, 20.1, 0.1);
SELECT pg_temp.seed_south_indian_food('Homemade Vegetable Cutlet / Sundal Snack', 'வீட்டு காய்கறி சிற்றுண்டி', 'SNACK', 'VEG', false, false, '100g', 100, 'g', 100, NULL, ARRAY['EVENING_SNACK'], 'Shallow pan roasted', 20, 'ECONOMICAL', 155, 4.8, 22.0, 5.2);
