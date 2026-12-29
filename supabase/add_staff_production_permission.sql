-- Let staff receive production access separately from cattle management.
DROP POLICY IF EXISTS farm_select ON public.cow_milk_records;
DROP POLICY IF EXISTS farm_write ON public.cow_milk_records;
CREATE POLICY farm_select ON public.cow_milk_records FOR SELECT TO authenticated
USING (farm_id = public.current_user_farm_id() AND (public.has_farm_permission('production') OR public.has_farm_permission('reports')));
CREATE POLICY farm_write ON public.cow_milk_records FOR ALL TO authenticated
USING (farm_id = public.current_user_farm_id() AND public.has_farm_permission('production'))
WITH CHECK (farm_id = public.current_user_farm_id() AND public.has_farm_permission('production'));

DROP POLICY IF EXISTS farm_select ON public.cows;
DROP POLICY IF EXISTS farm_write ON public.cows;
CREATE POLICY farm_select ON public.cows FOR SELECT TO authenticated
USING (farm_id = public.current_user_farm_id() AND (
    public.has_farm_permission('cattle') OR
    public.has_farm_permission('production') OR
    public.has_farm_permission('reports')
));
CREATE POLICY farm_write ON public.cows FOR ALL TO authenticated
USING (farm_id = public.current_user_farm_id() AND public.has_farm_permission('cattle'))
WITH CHECK (farm_id = public.current_user_farm_id() AND public.has_farm_permission('cattle'));
