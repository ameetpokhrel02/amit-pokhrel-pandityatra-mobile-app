import { useAuthStore } from '@/store/auth.store';
import * as SecureStore from 'expo-secure-store';

jest.mock('expo-secure-store');

const mockCustomerUser = {
  id: '1',
  name: 'Test Customer',
  phone: '+9779812345678',
  email: 'customer@example.com',
  role: 'customer' as const,
};

const mockPanditUser = {
  id: '2',
  name: 'Pandit Sharma',
  phone: '+9779801234567',
  email: 'pandit@example.com',
  role: 'pandit' as const,
};

describe('AuthStore', () => {
  beforeEach(async () => {
    await useAuthStore.getState().logout();
    jest.clearAllMocks();
  });

  describe('login', () => {
    it('should set user and tokens on successful login', async () => {
      await useAuthStore.getState().login(mockCustomerUser, {
        access: 'access-token',
        refresh: 'refresh-token',
      });

      const state = useAuthStore.getState();
      expect(state.user).toEqual(mockCustomerUser);
      expect(state.isAuthenticated).toBe(true);
      expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
        'access_token',
        'access-token'
      );
      expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
        'refresh_token',
        'refresh-token'
      );
    });

    it('should set correct role for customer', async () => {
      await useAuthStore.getState().login(mockCustomerUser, {
        access: 'token',
        refresh: 'refresh',
      });

      const state = useAuthStore.getState();
      expect(state.role).toBe('customer');
      expect(state.user?.role).toBe('customer');
    });

    it('should set correct role for pandit', async () => {
      await useAuthStore.getState().login(mockPanditUser, {
        access: 'token',
        refresh: 'refresh',
      });

      const state = useAuthStore.getState();
      expect(state.role).toBe('pandit');
      expect(state.user?.role).toBe('pandit');
    });
  });

  describe('logout', () => {
    it('should clear user data and tokens', async () => {
      await useAuthStore.getState().login(mockCustomerUser, {
        access: 'token',
        refresh: 'refresh',
      });

      expect(useAuthStore.getState().isAuthenticated).toBe(true);

      await useAuthStore.getState().logout();

      const state = useAuthStore.getState();
      expect(state.user).toBeNull();
      expect(state.isAuthenticated).toBe(false);
      expect(state.role).toBe('guest');
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('access_token');
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('refresh_token');
    });
  });

  describe('updateUser', () => {
    it('should update user profile data', async () => {
      await useAuthStore.getState().login(mockCustomerUser, {
        access: 'token',
        refresh: 'refresh',
      });

      useAuthStore.getState().updateUser({
        name: 'Updated Name',
        phone: '+9779800000000',
      });

      const state = useAuthStore.getState();
      expect(state.user?.name).toBe('Updated Name');
      expect(state.user?.phone).toBe('+9779800000000');
    });

    it('should not update if no user is logged in', () => {
      useAuthStore.getState().updateUser({ name: 'Should Not Update' });
      expect(useAuthStore.getState().user).toBeNull();
    });
  });
});
