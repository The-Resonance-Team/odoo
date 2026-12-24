import { describe, expect, test } from 'bun:test';

import {
  adjustedPaymentAmount,
  canAdjustAmountAction,
  changeCount,
  courseCandidatesForProduct,
  courseToFire,
  displayFireCourseButton,
  displayOrderButton,
  findCourseByName,
  highlightPay,
  planAddCourse,
  showAddCourse,
  showSaveOrderButton,
  showTransferCourse,
  unsetTableAction,
} from '../index';

// Odoo sources: services/pos_store.js and the restaurant patches of the
// product screen, action pad, order summary and payment lines.
describe('course planning', () => {
  test('first course of an order takes the lines and opens a second one', () => {
    const plan = planAddCourse({
      nextIndex: 1,
      existingCourseCount: 0,
      lineCount: 3,
      useCourseAllocation: false,
    });
    expect(plan.course).toEqual({ index: 1, name: 'Course 1', backendCourseId: null });
    expect(plan.assignLinesToFirstCourse).toBe(true);
    expect(plan.extraCourse).toEqual({ index: 2, name: 'Course 2' });
    expect(plan.selected).toBe('extra');
    expect(plan.serviceFeeCourse).toBe('extra');
  });

  test('course allocation does not add a second course', () => {
    const plan = planAddCourse({
      nextIndex: 2,
      existingCourseCount: 0,
      lineCount: 3,
      useCourseAllocation: true,
    });
    expect(plan.extraCourse).toBeNull();
    expect(plan.selected).toBe('first');
    expect(plan.serviceFeeCourse).toBe('first');
  });

  test('a later course does not take the lines, backend name wins', () => {
    const plan = planAddCourse({
      nextIndex: 3,
      existingCourseCount: 2,
      lineCount: 5,
      useCourseAllocation: false,
      backendCourseId: 9,
      backendCourseName: 'Dessert',
    });
    expect(plan.assignLinesToFirstCourse).toBe(false);
    expect(plan.extraCourse).toBeNull();
    expect(plan.course).toEqual({ index: 3, name: 'Dessert', backendCourseId: 9 });
  });

  test('no lines, no assignment', () => {
    expect(
      planAddCourse({
        nextIndex: 1,
        existingCourseCount: 0,
        lineCount: 0,
        useCourseAllocation: false,
      }).assignLinesToFirstCourse,
    ).toBe(false);
  });

  test('product course candidates prefer the selected category', () => {
    const categories = [
      { id: 1, courseId: 10, courseSequence: 2 },
      { id: 2, courseId: 20, courseSequence: 1 },
      { id: 3, courseId: null },
    ];
    expect(courseCandidatesForProduct([1, 2], null, categories).map((c) => c.courseId)).toEqual([
      20, 10,
    ]);
    expect(
      courseCandidatesForProduct(
        [1, 2],
        { id: 1, courseId: 10, courseSequence: 2 },
        categories,
      ).map((c) => c.courseId),
    ).toEqual([10]);
    expect(courseCandidatesForProduct([3], { id: 1, courseId: 10 }, categories)).toEqual([]);
  });

  test('find a course by name', () => {
    const courses = [{ name: 'Course 1' }, { name: 'Main' }];
    expect(findCourseByName(courses, 'Main')).toBe(courses[1]);
    expect(findCourseByName(courses, 'Dessert')).toBeUndefined();
  });

  test('course to fire must be ready', () => {
    const ready = { fired: false, lineIds: ['a'] };
    expect(courseToFire(ready)).toBe(ready);
    expect(courseToFire({ fired: true, lineIds: ['a'] })).toBeUndefined();
    expect(courseToFire({ fired: false, lineIds: [] })).toBeUndefined();
    expect(courseToFire(undefined)).toBeUndefined();
  });
});

describe('button and payment decisions', () => {
  test('change count sums preparation quantities', () => {
    expect(changeCount([2, 3])).toBe(5);
    expect(changeCount([])).toBe(0);
  });

  test('save order button hidden on a table', () => {
    expect(showSaveOrderButton(true, true)).toBe(false);
    expect(showSaveOrderButton(false, true)).toBe(true);
    expect(showSaveOrderButton(false, false)).toBe(false);
  });

  test('unset table action', () => {
    const base = {
      hasOrder: true,
      isBooked: false,
      isDirty: false,
      isOrderTransferMode: false,
      previousScreen: 'ProductScreen',
    };
    expect(unsetTableAction({ ...base, hasOrder: false })).toBe('none');
    expect(unsetTableAction(base)).toBe('remove');
    expect(unsetTableAction({ ...base, isBooked: true })).toBe('sync');
    expect(unsetTableAction({ ...base, isBooked: true, isDirty: true })).toBe('pending');
    expect(unsetTableAction({ ...base, isBooked: true, isOrderTransferMode: true })).toBe(
      'sync-order',
    );
    expect(
      unsetTableAction({
        ...base,
        isBooked: true,
        isOrderTransferMode: true,
        previousScreen: 'FeedbackScreen',
      }),
    ).toBe('none');
  });

  test('order button and pay highlight', () => {
    expect(displayOrderButton(false, 0)).toBe(false);
    expect(displayOrderButton(true, 0)).toBe(true);
    expect(displayOrderButton(false, 1)).toBe(true);
    expect(
      highlightPay({
        lineCount: 1,
        displayOrderButton: false,
        totalQuantity: 2,
        hasCourseToFire: false,
      }),
    ).toBe(true);
    expect(
      highlightPay({
        lineCount: 1,
        displayOrderButton: true,
        totalQuantity: 2,
        hasCourseToFire: false,
      }),
    ).toBe(false);
    expect(
      highlightPay({
        lineCount: 1,
        displayOrderButton: false,
        totalQuantity: 0,
        hasCourseToFire: false,
      }),
    ).toBe(false);
    expect(
      highlightPay({
        lineCount: 1,
        displayOrderButton: false,
        totalQuantity: 2,
        hasCourseToFire: true,
      }),
    ).toBe(false);
    expect(
      highlightPay({
        lineCount: 0,
        displayOrderButton: false,
        totalQuantity: 2,
        hasCourseToFire: false,
      }),
    ).toBe(false);
  });

  test('fire course button', () => {
    expect(
      displayFireCourseButton({ isDirectSale: false, hasCourses: true, hasCourseToFire: true }),
    ).toBe(true);
    expect(
      displayFireCourseButton({ isDirectSale: true, hasCourses: true, hasCourseToFire: true }),
    ).toBe(false);
    expect(
      displayFireCourseButton({ isDirectSale: false, hasCourses: false, hasCourseToFire: true }),
    ).toBe(false);
    expect(
      displayFireCourseButton({ isDirectSale: false, hasCourses: true, hasCourseToFire: false }),
    ).toBe(false);
  });

  test('add course and transfer course buttons', () => {
    expect(showAddCourse({ isRestaurant: true, isRefund: false, useCourseAllocation: false })).toBe(
      true,
    );
    expect(
      showAddCourse({
        isRestaurant: true,
        isRefund: false,
        useCourseAllocation: false,
        showRemainingButtons: true,
      }),
    ).toBe(false);
    expect(showAddCourse({ isRestaurant: true, isRefund: true, useCourseAllocation: false })).toBe(
      false,
    );
    expect(showAddCourse({ isRestaurant: true, isRefund: false, useCourseAllocation: true })).toBe(
      false,
    );
    expect(
      showAddCourse({ isRestaurant: false, isRefund: false, useCourseAllocation: false }),
    ).toBe(false);

    expect(showTransferCourse(true, true, false)).toBe(true);
    expect(showTransferCourse(true, false, true)).toBe(true);
    expect(showTransferCourse(true, false, false)).toBe(false);
    expect(showTransferCourse(false, true, true)).toBe(false);
  });

  test('payment adjustment', () => {
    expect(adjustedPaymentAmount(10, 25, 5)).toBe(30);
    expect(
      canAdjustAmountAction({ stateId: 'paid', canBeAdjusted: true, amountPaid: 5, priceIncl: 10 }),
    ).toBe(true);
    expect(
      canAdjustAmountAction({
        stateId: 'refunded',
        canBeAdjusted: true,
        amountPaid: 5,
        priceIncl: 10,
      }),
    ).toBe(true);
    expect(
      canAdjustAmountAction({
        stateId: 'pending',
        canBeAdjusted: true,
        amountPaid: 5,
        priceIncl: 10,
      }),
    ).toBe(false);
    expect(
      canAdjustAmountAction({
        stateId: 'paid',
        canBeAdjusted: false,
        amountPaid: 5,
        priceIncl: 10,
      }),
    ).toBe(false);
    expect(
      canAdjustAmountAction({
        stateId: 'paid',
        canBeAdjusted: true,
        amountPaid: 10,
        priceIncl: 10,
      }),
    ).toBe(false);
  });
});
