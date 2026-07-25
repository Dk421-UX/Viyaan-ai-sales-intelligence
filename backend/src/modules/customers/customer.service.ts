import { CustomerRepository } from "./customer.repository.js";
import type { CustomerCreateInput, CustomerListQuery, CustomerUpdateInput } from "./customer.validators.js";
import { AppError } from "../../utils/errors.js";

export class CustomerService {
  constructor(private readonly customerRepository = new CustomerRepository()) {}

  async createCustomer(workspaceId: string, input: CustomerCreateInput) {
    if (!input.force) {
      if (input.phone) {
        const existingPhone = await this.customerRepository.findDuplicate(workspaceId, "phone", input.phone);
        if (existingPhone) {
          throw new AppError(400, "DUPLICATE_WARNING", `DUPLICATE_WARNING: A customer named "${existingPhone.display_name}" already exists with phone number ${input.phone}`);
        }
      }
      if (input.email) {
        const existingEmail = await this.customerRepository.findDuplicate(workspaceId, "email", input.email);
        if (existingEmail) {
          throw new AppError(400, "DUPLICATE_WARNING", `DUPLICATE_WARNING: A customer named "${existingEmail.display_name}" already exists with email address ${input.email}`);
        }
      }
    }
    return this.customerRepository.create(workspaceId, input);
  }

  listCustomers(workspaceId: string, query: CustomerListQuery & { assignedEmployeeId?: string }) {
    return this.customerRepository.list(workspaceId, query);
  }

  updateCustomer(workspaceId: string, id: string, input: CustomerUpdateInput) {
    return this.customerRepository.update(workspaceId, id, input);
  }

  getCustomerById(workspaceId: string, id: string) {
    return this.customerRepository.findById(workspaceId, id);
  }

  deleteCustomer(workspaceId: string, id: string) {
    return this.customerRepository.softDelete(workspaceId, id);
  }
}
